const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { after, before, test } = require("node:test");
const { setup } = require("./fulfillment-fixture.cjs");

const { login, get, post, patch, request, send, rows } = setup(after);
const key = `extra-${randomUUID().slice(0, 8)}`;
let coordinator;
let staff;
let admin;
let product;
let warehouse;

before(async () => {
  coordinator = await login("coordinator01");
  staff = await login("warehouse01");
  const adminId = randomUUID();
  const adminUsername = `extra-admin-${adminId.slice(0, 8)}`;
  await rows(
    "INSERT INTO users(id,username,password_hash,role,active,version,updated_at) SELECT $1,$2,password_hash,'ADMIN',true,1,now() FROM users WHERE username='coordinator01'",
    [adminId, adminUsername],
  );
  admin = await login(adminUsername);
  product = await post("/products", coordinator, {
    product_code: `${key}-product`,
    name: "Sản phẩm kiểm thử bổ sung",
    unit: "cai",
    current_unit_price_vnd: "12000",
    unit_weight_kg: "0.250",
  });
  warehouse = await post("/warehouses", coordinator, {
    warehouse_code: `${key}-warehouse`,
    name: "Kho kiểm thử bổ sung",
    address: "Địa chỉ kiểm thử",
  });
  await patch(`/fulfillment/staff/${staff.id}`, coordinator, {
    warehouse_id: warehouse.id,
  });
});

test("TC-012 TC-013 TC-014 TC-015: CRUD đối tác, lọc danh mục và phạm vi kho có audit", async () => {
  const carrier = await post("/admin/carriers", admin, {
    code: `${key}-vc`,
    name: "Đối tác ban đầu",
  });
  assert.equal(
    (
      await post(
        "/admin/carriers",
        admin,
        { code: carrier.code, name: "Trùng" },
        409,
      )
    ).code,
    "CARRIER_CODE_DUPLICATE",
  );
  assert.equal(
    (
      await patch(
        `/admin/carriers/${carrier.id}`,
        admin,
        { code: `${key}-changed`, expected_version: carrier.version },
        422,
      )
    ).code,
    "VALIDATION_FAILED",
  );
  await request("/admin/carriers/" + carrier.id, 404, {
    method: "DELETE",
    session: admin,
  });
  const changed = await patch(`/admin/carriers/${carrier.id}`, admin, {
    name: "Đối tác đã sửa",
    expected_version: carrier.version,
  });
  const inactive = await patch(`/admin/carriers/${carrier.id}`, admin, {
    active: false,
    expected_version: changed.version,
  });
  assert.equal(inactive.active, false);
  assert.equal(
    (await get(`/admin/carriers?q=${carrier.code}&active=false`, admin))
      .items[0].id,
    carrier.id,
  );
  await get("/admin/carriers", coordinator, 403);

  const products = await get(
    `/products?q=${key}&active=true&page=1&page_size=1`,
    staff,
  );
  assert.equal(products.items[0].id, product.id);
  assert.equal("current_unit_price_vnd" in products.items[0], false);
  const warehouses = await get("/warehouses?page=1&page_size=100", staff);
  assert.deepEqual(
    warehouses.items.map((item) => item.id),
    [warehouse.id],
  );

  const other = await post("/warehouses", coordinator, {
    warehouse_code: key + "-other",
    name: "Kho ngoài phạm vi",
    address: "Địa chỉ B",
  });
  await get("/warehouses/" + other.id, staff, 403);
  for (const w of [warehouse, other]) {
    assert.equal((await get("/warehouses/" + w.id, coordinator)).id, w.id);
  }
  const second = await post("/products", coordinator, {
    product_code: key + "-second",
    name: key + " mẫu",
    unit: "cai",
    current_unit_price_vnd: "15000",
  });
  for (const user of [staff, coordinator]) {
    const ids = new Set();
    for (const page of [1, 2]) {
      const row = (
        await get("/products?q=" + key + "&page_size=1&page=" + page, user)
      ).items[0];
      ids.add(row.id);
      assert.equal("current_unit_price_vnd" in row, user === coordinator);
    }
    assert.deepEqual(ids, new Set([second.id, product.id]));
  }
  await patch("/products/" + second.id, coordinator, {
    active: false,
    acknowledge_warnings: true,
  });
  for (const user of [staff, coordinator]) {
    const inactive = await get("/products?q=" + key + "&active=false", user);
    assert.deepEqual(
      inactive.items.map((p) => p.id),
      [second.id],
    );
    assert.equal(
      "current_unit_price_vnd" in (await get("/products/" + second.id, user)),
      user === coordinator,
    );
  }
  const audit = await rows(
    "SELECT action FROM audit_logs WHERE entity_type='CARRIER' AND entity_id=$1 ORDER BY created_at,id",
    [carrier.id],
  );
  assert.deepEqual(
    audit.map((item) => item.action),
    ["CARRIER_CREATED", "CARRIER_UPDATED", "CARRIER_UPDATED"],
  );
});

test("TC-016 TC-017 TC-018: mã danh mục, cảnh báo đổi đơn vị và inactive bảo toàn lịch sử", async () => {
  const duplicate = await post("/products", coordinator, {
    product_code: `${key}-duplicate`,
    name: "Sản phẩm trùng",
    unit: "cai",
    current_unit_price_vnd: "1",
  });
  assert.equal(
    (
      await post(
        "/products",
        coordinator,
        {
          product_code: duplicate.product_code,
          name: "Trùng mã",
          unit: "cai",
          current_unit_price_vnd: "1",
        },
        409,
      )
    ).code,
    "PRODUCT_CODE_DUPLICATE",
  );
  assert.equal(
    (
      await post(
        "/products",
        coordinator,
        {
          product_code: `${key}-negative`,
          name: "Giá âm",
          unit: "cai",
          current_unit_price_vnd: "-1",
        },
        422,
      )
    ).code,
    "VALIDATION_FAILED",
  );

  const originalId = product.id;
  product = await patch(`/products/${product.id}`, coordinator, {
    product_code: `${key}-renamed`,
    name: "Sản phẩm đã đổi mã",
  });
  assert.equal(product.id, originalId);
  const inventoryPath = `/warehouses/${warehouse.id}/inventory/${product.id}`;
  const initial = await request(inventoryPath, 200, {
    method: "PUT",
    session: coordinator,
    body: { quantity: 50, expected_version: 0, reason: "Kiểm kê đổi đơn vị" },
  });
  const renamed = await patch("/warehouses/" + warehouse.id, coordinator, {
    warehouse_code: key + "-new",
    address: "Địa chỉ mới",
  });
  assert.equal(renamed.id, warehouse.id);
  await patch(
    "/warehouses/" + warehouse.id,
    coordinator,
    { warehouse_code: key + "-other" },
    409,
  );
  await patch(
    "/products/" + product.id,
    coordinator,
    { product_code: duplicate.product_code },
    409,
  );
  for (const path of [
    "/warehouses/" + warehouse.id,
    "/products/" + product.id,
  ]) {
    await request(path, 404, { method: "DELETE", session: coordinator });
  }
  const order = await post("/orders", coordinator, {
    order_code: key + "-snapshot",
    recipient_name: "Mẫu",
    recipient_phone: "0900000014",
    delivery_address: "Hà Nội",
    items: [{ product_id: product.id, quantity: 1 }],
  });
  await post(
    "/orders/" + order.id + "/confirm",
    coordinator,
    { warehouse_id: warehouse.id },
    200,
  );
  assert.equal(
    (
      await patch(
        `/products/${product.id}`,
        coordinator,
        { unit: "thung" },
        409,
      )
    ).code,
    "CATALOG_CONFIRMATION_REQUIRED",
  );
  product = await patch(`/products/${product.id}`, coordinator, {
    unit: "thung",
    acknowledge_warnings: true,
  });
  assert.equal(
    (
      await rows("SELECT unit_snapshot FROM order_items WHERE order_id=$1", [
        order.id,
      ])
    )[0].unit_snapshot,
    "cai",
  );
  assert.equal(product.unit, "thung");
  assert.equal(
    (
      await rows(
        "SELECT quantity FROM inventories WHERE warehouse_id=$1 AND product_id=$2",
        [warehouse.id, product.id],
      )
    )[0].quantity,
    50,
  );

  assert.equal(
    (
      await patch(
        `/warehouses/${warehouse.id}`,
        coordinator,
        { active: false },
        409,
      )
    ).code,
    "CATALOG_CONFIRMATION_REQUIRED",
  );
  const inactiveWarehouse = await patch(
    `/warehouses/${warehouse.id}`,
    coordinator,
    { active: false, acknowledge_warnings: true },
  );
  assert.equal(inactiveWarehouse.active, false);
  product = await patch(`/products/${product.id}`, coordinator, {
    active: false,
    acknowledge_warnings: true,
  });
  assert.equal(product.active, false);
  assert.equal(
    (
      await post(
        "/orders",
        coordinator,
        {
          order_code: `${key}-inactive-order`,
          recipient_name: "Người nhận",
          recipient_phone: "0900000013",
          delivery_address: "Địa chỉ",
          items: [{ product_id: product.id, quantity: 1 }],
        },
        422,
      )
    ).code,
    "PRODUCT_INACTIVE",
  );

  const audit = await rows(
    "SELECT action,reason FROM audit_logs WHERE entity_id=ANY($1::uuid[]) ORDER BY created_at,id",
    [[product.id, warehouse.id]],
  );
  assert.ok(
    audit.some(
      (item) =>
        item.action === "PRODUCT_UPDATED" && item.reason?.includes("đơn vị"),
    ),
  );
  assert.ok(
    audit.some(
      (item) =>
        item.action === "WAREHOUSE_UPDATED" &&
        item.reason?.includes("ngừng hoạt động"),
    ),
  );
  assert.equal(initial.quantity, 50);
});

test("TC-019 TC-020 TC-021 TC-022 TC-023 TC-024: tồn, ledger, inactive và tranh optimistic version", async () => {
  const zeroProduct = await post("/products", coordinator, {
    product_code: `${key}-zero`,
    name: "Sản phẩm tồn 0",
    unit: "cai",
    current_unit_price_vnd: "0",
  });
  const unknownProduct = await post("/products", coordinator, {
    product_code: `${key}-unknown`,
    name: "Sản phẩm chưa kiểm kê",
    unit: "cai",
    current_unit_price_vnd: "0",
  });
  const normal = await post("/products", coordinator, {
    product_code: key + "-normal",
    name: "Tồn có giữ",
    unit: "cai",
    current_unit_price_vnd: "100",
  });
  const base = "/warehouses/" + warehouse.id + "/inventory";
  const adjust = (quantity, expected_version, status = 200) =>
    request(base + "/" + normal.id, status, {
      method: "PUT",
      session: coordinator,
      body: { quantity, expected_version, reason: "Kiểm đếm" },
    });
  const initial = await adjust(100, 0);
  const next = await adjust(85, initial.version);
  const history = await get(base + "/" + normal.id + "/movements", coordinator);
  assert.deepEqual(
    history.items.map((m) => [
      m.movement_type,
      m.delta_on_hand,
      m.actor_id,
      m.reason,
    ]),
    [
      ["ADJUST", -15, coordinator.id, "Kiểm đếm"],
      ["INIT", 100, coordinator.id, "Kiểm đếm"],
    ],
  );
  const trigger = "qa_ledger_" + randomUUID().replaceAll("-", "");
  await rows(`CREATE FUNCTION ${trigger}() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN RAISE EXCEPTION 'test rollback'; END; $$`);
  try {
    await rows(`CREATE TRIGGER ${trigger} BEFORE INSERT ON inventory_movements FOR EACH ROW
      WHEN (NEW.product_id='${normal.id}'::uuid) EXECUTE FUNCTION ${trigger}()`);
    try {
      await adjust(50, next.version, 500);
      assert.equal(
        (
          await rows("SELECT quantity FROM inventories WHERE product_id=$1", [
            normal.id,
          ])
        )[0].quantity,
        85,
      );
    } finally {
      await rows(`DROP TRIGGER ${trigger} ON inventory_movements`);
    }
  } finally {
    await rows(`DROP FUNCTION ${trigger}()`);
  }
  await adjust(20, next.version);
  await rows("UPDATE inventories SET reserved_quantity=5 WHERE product_id=$1", [
    normal.id,
  ]);
  const zeroPath = `/warehouses/${warehouse.id}/inventory/${zeroProduct.id}`;
  await request(zeroPath, 200, {
    method: "PUT",
    session: coordinator,
    body: { quantity: 0, expected_version: 0, reason: "Khởi tạo tồn 0" },
  });
  for (const user of [staff, coordinator]) {
    const item = (
      await get(base + "?product_code=" + normal.product_code, user)
    ).items[0];
    assert.deepEqual(
      [item.quantity, item.reserved_quantity, item.available_quantity],
      [20, 5, 15],
    );
    assert.equal(
      (await get(base + "?product_code=" + zeroProduct.product_code, user))
        .items[0].quantity,
      0,
    );
    assert.equal(
      (await get(base + "?product_code=" + unknownProduct.product_code, user))
        .inventory_status,
      "UNKNOWN",
    );
  }
  assert.equal(
    (
      await get(
        `/warehouses/${warehouse.id}/inventory?product_code=${zeroProduct.product_code}`,
        coordinator,
      )
    ).inventory_status,
    "KNOWN",
  );
  assert.equal(
    (
      await get(
        `/warehouses/${warehouse.id}/inventory?product_code=${unknownProduct.product_code}`,
        coordinator,
      )
    ).inventory_status,
    "UNKNOWN",
  );
  assert.equal(
    (
      await request(
        `/warehouses/${warehouse.id}/inventory/${unknownProduct.id}`,
        422,
        {
          method: "PUT",
          session: coordinator,
          body: { quantity: 5, expected_version: 0 },
        },
      )
    ).code,
    "VALIDATION_FAILED",
  );
  assert.equal(
    (
      await request(
        `/warehouses/${warehouse.id}/inventory/${unknownProduct.id}`,
        422,
        {
          method: "PUT",
          session: coordinator,
          body: { quantity: -1, expected_version: 0, reason: "Âm" },
        },
      )
    ).code,
    "VALIDATION_FAILED",
  );

  let current = await request(
    `/warehouses/${warehouse.id}/inventory/${unknownProduct.id}`,
    200,
    {
      method: "PUT",
      session: coordinator,
      body: { quantity: 30, expected_version: 0, reason: "Kiểm kê đầu kỳ" },
    },
  );
  await rows(
    "UPDATE inventories SET reserved_quantity=10 WHERE warehouse_id=$1 AND product_id=$2",
    [warehouse.id, unknownProduct.id],
  );
  assert.equal(
    (
      await request(
        `/warehouses/${warehouse.id}/inventory/${unknownProduct.id}`,
        422,
        {
          method: "PUT",
          session: coordinator,
          body: {
            quantity: 8,
            expected_version: current.version,
            reason: "Không được thấp hơn giữ",
          },
        },
      )
    ).code,
    "INVALID_QUANTITY",
  );
  await rows(
    "UPDATE inventories SET reserved_quantity=0 WHERE warehouse_id=$1 AND product_id=$2",
    [warehouse.id, unknownProduct.id],
  );

  const path = `/warehouses/${warehouse.id}/inventory/${unknownProduct.id}`;
  current = await request(path, 200, {
    method: "PUT",
    session: coordinator,
    body: {
      quantity: 8,
      expected_version: current.version,
      reason: "Sau giải phóng lượng giữ",
    },
  });
  assert.equal(current.quantity, 8);
  const attempts = await Promise.all([
    send(path, {
      method: "PUT",
      session: coordinator,
      body: {
        quantity: 25,
        expected_version: current.version,
        reason: "Điều chỉnh A",
      },
    }),
    send(path, {
      method: "PUT",
      session: coordinator,
      body: {
        quantity: 28,
        expected_version: current.version,
        reason: "Điều chỉnh B",
      },
    }),
  ]);
  assert.deepEqual(attempts.map((item) => item.status).sort(), [200, 409]);
  current = attempts.find((item) => item.status === 200).data;
  assert.ok([25, 28].includes(current.quantity));

  await patch(`/products/${unknownProduct.id}`, coordinator, {
    active: false,
    acknowledge_warnings: true,
  });
  const inactiveAdjusted = await request(path, 200, {
    method: "PUT",
    session: coordinator,
    body: {
      quantity: 12,
      expected_version: current.version,
      reason: "Kiểm kê cuối kỳ",
    },
  });
  assert.equal(inactiveAdjusted.quantity, 12);
  const movements = await get(
    `${path}/movements?movement_type=ADJUST&from=2020-01-01T00:00:00.000Z&to=2099-01-01T00:00:00.000Z`,
    coordinator,
  );
  const last = movements.items[0];
  assert.deepEqual(
    [last.before_on_hand, last.delta_on_hand, last.after_on_hand],
    [current.quantity, 12 - current.quantity, 12],
  );
  assert.deepEqual(
    [last.before_reserved, last.delta_reserved, last.after_reserved],
    [0, 0, 0],
  );
  assert.equal(last.actor_id, coordinator.id);
  assert.match(last.created_at, /Z$/);
  assert.ok("reference_type" in last && "reference_id" in last);
  for (const method of ["PATCH", "DELETE"]) {
    await request(path + "/movements/" + last.id, 404, {
      method,
      session: coordinator,
    });
  }
  await post(
    "/orders",
    coordinator,
    {
      order_code: key + "-inactive-check",
      recipient_name: "Mẫu",
      recipient_phone: "0900000014",
      delivery_address: "Hà Nội",
      items: [{ product_id: unknownProduct.id, quantity: 1 }],
    },
    422,
  );
  assert.ok(movements.items.some((item) => item.reason === "Kiểm kê cuối kỳ"));
  await get(`${path}/movements`, staff, 403);
  assert.equal(
    (
      await rows(
        "SELECT count(*)::int AS count FROM inventory_movements WHERE warehouse_id=$1 AND product_id=$2 AND movement_type='ADJUST'",
        [warehouse.id, unknownProduct.id],
      )
    )[0].count,
    3,
  );
});
