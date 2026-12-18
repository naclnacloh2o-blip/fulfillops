const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { Client } = require("pg");

function setup(after) {
  const base = process.env.AUTH_TEST_BASE_URL;
  const database = new URL(process.env.AUTH_TEST_DATABASE_URL ?? "about:blank");
  if (
    !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(base ?? "") ||
    !["postgresql:", "postgres:"].includes(database.protocol) ||
    !["localhost", "127.0.0.1"].includes(database.hostname) ||
    !database.pathname.startsWith("/fulfillops_test") ||
    process.env.FULFILLOPS_TEST_ALLOW_WRITES !== "yes"
  ) {
    throw new Error(
      "Use a disposable local fulfillops_test database with explicit write permission.",
    );
  }
  const db = new Client({ connectionString: database.toString() });
  const connected = db.connect();
  after(async () => {
    await connected;
    await db.end();
  });

  async function send(
    path,
    { method = "GET", session, body, form, headers: customHeaders = {} } = {},
  ) {
    const headers = { ...customHeaders };
    if (method !== "GET") headers.origin = "http://localhost:5173";
    if (body !== undefined) headers["content-type"] = "application/json";
    if (session) {
      headers.cookie = session.cookie;
      if (method !== "GET") headers["x-csrf-token"] = session.csrf;
    }
    const response = await fetch(base + "/api" + path, {
      method,
      headers,
      body: form ?? (body === undefined ? undefined : JSON.stringify(body)),
    });
    const data = response.status === 204 ? null : await response.json();
    return { status: response.status, response, data };
  }

  async function request(path, status, options) {
    const result = await send(path, options);
    assert.equal(
      result.status,
      status,
      (options?.method ?? "GET") +
        " " +
        path +
        " " +
        JSON.stringify(result.data),
    );
    return result.data;
  }

  async function login(
    username,
    password = process.env.FULFILLOPS_DEMO_PASSWORD ?? "FulfillOps-Demo-2026!",
  ) {
    const result = await send("/auth/login", {
      method: "POST",
      body: {
        username,
        password,
      },
    });
    assert.equal(result.status, 200, JSON.stringify(result.data));
    const cookies = result.response.headers
      .getSetCookie()
      .map((header) => header.split(";", 1)[0]);
    const csrf = cookies.find((cookie) =>
      cookie.startsWith("fulfillops_csrf="),
    );
    return {
      id: result.data.user.id,
      cookie: cookies.join("; "),
      csrf: decodeURIComponent(csrf.split("=")[1]),
    };
  }

  const post = (path, session, body, status = 201) =>
    request(path, status, { method: "POST", session, body });
  const patch = (path, session, body, status = 200) =>
    request(path, status, { method: "PATCH", session, body });
  const get = (path, session, status = 200) =>
    request(path, status, { session });
  const rows = async (sql, params) => (await db.query(sql, params)).rows;
  const stock = async (warehouse, product) =>
    (
      await rows(
        "SELECT quantity,reserved_quantity,version FROM inventories WHERE warehouse_id=$1 AND product_id=$2",
        [warehouse, product],
      )
    )[0];

  async function fixture(quantities = [10, 6], productFields = {}) {
    const co = await login("coordinator01");
    const key = "qa-" + randomUUID().slice(0, 8);
    const product = await post("/products", co, {
      product_code: key,
      name: "Sản phẩm QA",
      unit: "cai",
      current_unit_price_vnd: "1000",
      unit_weight_kg: "0.500",
      ...productFields,
    });
    const warehouses = [];
    for (const [index, quantity] of quantities.entries()) {
      const warehouse = await post("/warehouses", co, {
        warehouse_code: key + "-" + index,
        name: "Kho QA " + index,
        address: "Địa chỉ QA",
      });
      await request(
        "/warehouses/" + warehouse.id + "/inventory/" + product.id,
        200,
        {
          method: "PUT",
          session: co,
          body: { quantity, reason: "Khởi tạo tồn kho fixture" },
        },
      );
      warehouses.push(warehouse);
    }
    let orderNumber = 0;
    async function order(quantity, orderFields = {}) {
      const created = await post("/orders", co, {
        order_code: key + "-o" + orderNumber++,
        recipient_name: "Người nhận QA",
        delivery_address: "Địa chỉ thử nghiệm",
        items: [{ product_id: product.id, quantity }],
        ...orderFields,
      });
      return post("/orders/" + created.id + "/confirm", co, undefined, 200);
    }
    const approvalPath = (saved) =>
      "/fulfillment/orders/" + saved.id + "/approve";
    const line = (saved, warehouse, quantity) => ({
      order_item_id: saved.items[0].id,
      warehouse_id: warehouse.id,
      quantity,
    });
    const approve = (saved, lines, status = 201) =>
      post(approvalPath(saved), co, { lines }, status);
    return { co, product, warehouses, order, line, approve, approvalPath };
  }

  async function makeAccount(exampleUsername) {
    const id = randomUUID();
    const username = "qa-" + id.slice(0, 12);
    await rows(
      "INSERT INTO users(id,username,password_hash,role,active,updated_at) SELECT $1,$2,password_hash,role,true,now() FROM users WHERE username=$3",
      [id, username, exampleUsername],
    );
    return login(username);
  }

  async function issue(coordinator, staff, allocation) {
    const path = "/fulfillment/tasks/" + allocation.task.id;
    await patch("/fulfillment/staff/" + staff.id, coordinator, {
      warehouse_id: allocation.warehouse_id,
    });
    await patch(path, coordinator, { action: "assign", assignee_id: staff.id });
    await patch(path, staff, { action: "start" });
    await patch(path, staff, { action: "ready" });
    const result = await patch(path, staff, { action: "issue" });
    assert.equal(result.status, "ISSUED");
    return result;
  }

  return {
    db,
    send,
    request,
    login,
    get,
    post,
    patch,
    rows,
    stock,
    fixture,
    makeAccount,
    issue,
  };
}

module.exports = { setup };
