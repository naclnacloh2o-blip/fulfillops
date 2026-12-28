import { JSDOM } from "jsdom";
import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import React from "react";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost:5173/fulfillment",
});
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  location: dom.window.location,
  Event: dom.window.Event,
});
Object.defineProperty(globalThis, "navigator", {
  value: dom.window.navigator,
  configurable: true,
});
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const { render, screen, fireEvent, cleanup, waitFor } =
  await import("@testing-library/react");
const { FulfillmentPage } =
  await import("../src/features/fulfillment/FulfillmentPage");

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/fulfillment");
  window.sessionStorage.clear();
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const order = {
  id: "order-1",
  order_code: "DH-001",
  recipient_name: "Khách thử",
  delivery_address: "Hà Nội",
  status: "CONFIRMED",
  created_by: "coordinator-1",
  confirmed_at: "2026-11-30T01:00:00.000Z",
  cancelled_at: null,
  created_at: "2026-11-30T00:00:00.000Z",
  updated_at: "2026-11-30T01:00:00.000Z",
  version: 1,
  item_type_count: 1,
  order_total_vnd: "60000",
  items: [
    {
      id: "item-1",
      product_id: "product-1",
      product_code_snapshot: "nuoc-001",
      product_name_snapshot: "Nước lọc",
      unit_snapshot: "chai",
      quantity: 10,
      unit_price_vnd_snapshot: "6000",
      unit_weight_kg_snapshot: "0.5",
      line_total_vnd: "60000",
    },
  ],
};

const warehouses = [
  {
    id: "warehouse-1",
    warehouse_code: "HN",
    name: "Kho Hà Nội",
    address: "Hà Nội",
    active: true,
  },
  {
    id: "warehouse-2",
    warehouse_code: "BN",
    name: "Kho Bắc Ninh",
    address: "Bắc Ninh",
    active: true,
  },
];

function mockCoordinatorStock(availableByWarehouse: readonly [number, number]) {
  let approval: unknown;
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url === "/api/orders?page=1&page_size=100&status=CONFIRMED")
      return json({
        items: [
          {
            id: "order-1",
            order_code: "DH-001",
            status: "CONFIRMED",
            item_type_count: 1,
          },
        ],
        pagination: { page: 1, page_size: 100, total_items: 1, total_pages: 1 },
      });
    if (url === "/api/warehouses?page=1&page_size=100")
      return json({
        items: warehouses,
        pagination: { page: 1, page_size: 100, total_items: 2, total_pages: 1 },
      });
    if (url === "/api/fulfillment/staff")
      return json({
        items: [
          {
            id: "staff-1",
            full_name: "Nhân viên Hà",
            email: "ha@example.test",
            warehouse_id: "warehouse-1",
          },
        ],
      });
    if (url === "/api/orders/order-1") return json(order);
    if (url === "/api/orders/order-1/availability")
      return json({
        order_id: "order-1",
        order_code: "DH-001",
        calculated_at: "2026-11-30T02:00:00.000Z",
        reservation_created: false,
        warehouses: warehouses.map((warehouse, index) => {
          const available = availableByWarehouse[index];
          const shortage = Math.max(0, order.items[0].quantity - available);
          const status = shortage > 0 ? "SHORTAGE" : "ENOUGH";
          return {
            warehouse_id: warehouse.id,
            warehouse_code: warehouse.warehouse_code,
            warehouse_name: warehouse.name,
            status,
            items: [
              {
                product_code: "nuoc-001",
                product_name: "Nước lọc",
                unit: "chai",
                required_quantity: order.items[0].quantity,
                available_quantity: available,
                shortage_quantity: shortage,
                status,
              },
            ],
          };
        }),
      });
    if (url === "/api/fulfillment?order_id=order-1") return json({ items: [] });
    if (url === "/api/fulfillment/orders/order-1/approve") {
      approval = JSON.parse(String(init?.body));
      return json(
        {
          items: [
            {
              id: "allocation-1",
              order_id: "order-1",
              order_code: "DH-001",
              warehouse_id: "warehouse-1",
              warehouse_code: "HN",
              warehouse_name: "Kho Hà Nội",
              status: "HELD",
              items: [
                {
                  id: "allocation-item-1",
                  order_item_id: "item-1",
                  product_code: "nuoc-001",
                  product_name: "Nước lọc",
                  quantity: 6,
                  unit: "chai",
                },
              ],
              task: {
                id: "task-1",
                status: "PENDING",
                assignee_id: null,
                assignee_name: null,
                reason: null,
              },
            },
          ],
        },
        201,
      );
    }
    throw new Error(`Unexpected fetch ${url}`);
  };
  return () => approval;
}

test("TC-033 điều phối viên chọn một kho đủ hàng cho đơn lịch sử", async () => {
  const getApproval = mockCoordinatorStock([6, 12]);
  render(<FulfillmentPage role="COORDINATOR" userId="coordinator-1" />);
  const selector = await screen.findByLabelText<HTMLSelectElement>(
    "Kho giữ đủ hàng",
    {},
    { timeout: 5_000 },
  );
  assert.deepEqual([...selector.options].map((option) => option.value), ["", "warehouse-2"]);
  assert.equal(getApproval(), undefined);
  fireEvent.change(selector, { target: { value: "warehouse-2" } });
  fireEvent.click(screen.getByRole("button", { name: "Giữ đủ hàng" }));
  await waitFor(() => assert.deepEqual(getApproval(), {
    lines: [{ order_item_id: "item-1", warehouse_id: "warehouse-2", quantity: 10 }],
  }));
  assert.ok(await screen.findByText("Đã giữ đủ hàng cho đơn lịch sử."));
});

test("TC-032 tổng tồn đủ qua hai kho vẫn khóa giữ hàng khi từng kho thiếu", async () => {
  const getApproval = mockCoordinatorStock([6, 8]);
  render(<FulfillmentPage role="COORDINATOR" userId="coordinator-1" />);
  const selector = await screen.findByLabelText<HTMLSelectElement>("Kho giữ đủ hàng");
  assert.deepEqual([...selector.options].map((option) => option.value), [""]);
  const approve = screen.getByRole<HTMLButtonElement>("button", { name: "Giữ đủ hàng" });
  assert.equal(approve.disabled, true);
  fireEvent.click(approve);
  assert.equal(getApproval(), undefined);
});

test("TC-044 nhân viên kho soạn hàng đến READY", async () => {
  const taskUpdates: unknown[] = [];
  const allocation = {
    id: "allocation-1",
    order_id: "order-1",
    order_code: "DH-001",
    warehouse_id: "warehouse-1",
    warehouse_code: "HN",
    warehouse_name: "Kho Hà Nội",
    status: "HELD",
    items: [
      {
        id: "allocation-item-1",
        order_item_id: "item-1",
        product_code: "nuoc-001",
        product_name: "Nước lọc",
        quantity: 6,
        unit: "chai",
      },
    ],
    task: {
      id: "task-1",
      status: "ASSIGNED",
      assignee_id: "staff-1",
      assignee_name: "Nhân viên Hà",
      reason: null,
    },
  };
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url === "/api/fulfillment") return json({ items: [allocation] });
    if (url === "/api/fulfillment/tasks/task-1") {
      const payload = JSON.parse(String(init?.body)) as { action: string };
      taskUpdates.push(payload);
      const status = payload.action === "start" ? "IN_PROGRESS" : "READY";
      return json({
        ...allocation,
        status: "HELD",
        task: { ...allocation.task, status },
      });
    }
    throw new Error(`Unexpected fetch ${url}`);
  };

  render(<FulfillmentPage role="WAREHOUSE_STAFF" userId="staff-1" />);
  assert.ok(await screen.findByRole("heading", { name: /nhiệm vụ của tôi/i }));
  assert.equal(screen.queryByText(/nhân viên kho/i), null);
  fireEvent.click(screen.getByRole("button", { name: /bắt đầu soạn/i }));
  await waitFor(() => assert.deepEqual(taskUpdates, [{ action: "start" }]));
  assert.ok(await screen.findByText(/đang soạn/i));
  fireEvent.click(screen.getByRole("button", { name: /đánh dấu sẵn sàng/i }));
  await waitFor(() =>
    assert.deepEqual(taskUpdates, [{ action: "start" }, { action: "ready" }]),
  );
  assert.ok(await screen.findByText("Sẵn sàng bàn giao cho đối tác."));
  assert.equal(screen.queryByRole("button", { name: /xuất hàng/i }), null);
});

for (const status of ["IN_PROGRESS", "BLOCKED", "READY"]) {
test(`TC-042 chuyển giao nhiệm vụ ${status} với lý do riêng`, async () => {
  const updates: unknown[] = [];
  const allocation = {
    id: "allocation-1",
    order_id: "order-1",
    order_code: "DH-001",
    warehouse_id: "warehouse-1",
    warehouse_code: "HN",
    warehouse_name: "Kho Hà Nội",
    status: "HELD",
    items: [
      {
        id: "allocation-item-1",
        order_item_id: "item-1",
        product_code: "nuoc-001",
        product_name: "Nước lọc",
        quantity: 6,
        unit: "chai",
      },
    ],
    task: {
      id: "task-1",
      status,
      assignee_id: "staff-1",
      assignee_name: "Nhân viên Hà",
      reason: null,
    },
  };
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url === "/api/orders?page=1&page_size=100&status=CONFIRMED")
      return json({
        items: [{ id: "order-1", order_code: "DH-001", status: "CONFIRMED" }],
        pagination: { page: 1, page_size: 100, total_items: 1, total_pages: 1 },
      });
    if (url === "/api/warehouses?page=1&page_size=100")
      return json({ items: warehouses });
    if (url === "/api/fulfillment/staff")
      return json({
        items: [
          {
            id: "staff-1",
            full_name: "Nhân viên Hà",
            email: "ha@example.test",
            warehouse_id: "warehouse-1",
          },
          {
            id: "staff-2",
            full_name: "Nhân viên Lan",
            email: "lan@example.test",
            warehouse_id: "warehouse-1",
          },
        ],
      });
    if (url === "/api/orders/order-1") return json(order);
    if (url === "/api/orders/order-1/availability")
      return json({ order_id: "order-1", warehouses: [] });
    if (url === "/api/fulfillment?order_id=order-1")
      return json({ items: [allocation] });
    if (url === "/api/fulfillment/tasks/task-1") {
      updates.push(JSON.parse(String(init?.body)));
      return json({
        ...allocation,
        task: {
          ...allocation.task,
          assignee_id: "staff-2",
          assignee_name: "Nhân viên Lan",
        },
      });
    }
    throw new Error(`Unexpected fetch ${url}`);
  };

  render(<FulfillmentPage role="COORDINATOR" userId="coordinator-1" />);
  const recipient = await screen.findByLabelText("Người nhận chuyển giao HN");
  assert.deepEqual(
    Array.from((recipient as HTMLSelectElement).options, (option) => option.value),
    ["", "staff-2"],
  );
  fireEvent.click(screen.getByRole("button", { name: "Chuyển giao nhiệm vụ" }));
  await screen.findByText("Hãy chọn người nhận chuyển giao.");
  assert.equal(updates.length, 0);
  if (status === "BLOCKED") {
    fireEvent.change(screen.getByLabelText("Lý do mở lại HN"), { target: { value: "Đã tìm đủ hàng" } });
    assert.equal((screen.getByLabelText("Lý do chuyển giao HN") as HTMLInputElement).value, "");
  }
  fireEvent.change(
    recipient,
    { target: { value: "staff-2" } },
  );
  fireEvent.change(screen.getByLabelText("Lý do chuyển giao HN"), {
    target: { value: "Nhân viên hiện tại không thể tiếp tục" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Chuyển giao nhiệm vụ" }),
  );
  await waitFor(() =>
    assert.deepEqual(updates, [
      {
        action: "transfer",
        assignee_id: "staff-2",
        reason: "Nhân viên hiện tại không thể tiếp tục",
      },
    ]),
  );
  assert.ok(await screen.findByText(/Người phụ trách: Nhân viên Lan/));
  assert.equal((screen.getByLabelText("Lý do chuyển giao HN") as HTMLInputElement).value, "");
});
}

test("TC-046 warehouse staff không thể thao tác task được giao cho người khác", async () => {
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url === "/api/fulfillment")
      return json({
        items: [
          {
            id: "allocation-2",
            order_id: "order-1",
            order_code: "DH-001",
            warehouse_id: "warehouse-1",
            warehouse_code: "HN",
            warehouse_name: "Kho Hà Nội",
            status: "HELD",
            items: [
              {
                id: "allocation-item-2",
                order_item_id: "item-1",
                product_code: "nuoc-001",
                product_name: "Nước lọc",
                quantity: 4,
                unit: "chai",
              },
            ],
            task: {
              id: "task-2",
              status: "ASSIGNED",
              assignee_id: "staff-2",
              assignee_name: "Nhân viên khác",
              reason: null,
            },
          },
        ],
      });
    throw new Error(`Unexpected fetch ${url}`);
  };

  render(<FulfillmentPage role="WAREHOUSE_STAFF" userId="staff-1" />);
  assert.ok(await screen.findByText(/được giao cho nhân viên khác/i));
  assert.equal(screen.queryByRole("button", { name: /bắt đầu soạn/i }), null);
});

test("TC-046 warehouse staff báo sai lệch kèm lý do", async () => {
  let taskUpdate: unknown;
  const allocation = {
    id: "allocation-3",
    order_id: "order-1",
    order_code: "DH-001",
    warehouse_id: "warehouse-1",
    warehouse_code: "HN",
    warehouse_name: "Kho Hà Nội",
    status: "HELD",
    items: [
      {
        id: "allocation-item-3",
        order_item_id: "item-1",
        product_code: "nuoc-001",
        product_name: "Nước lọc",
        quantity: 4,
        unit: "chai",
      },
    ],
    task: {
      id: "task-3",
      status: "IN_PROGRESS",
      assignee_id: "staff-1",
      assignee_name: "Nhân viên Hà",
      reason: null,
    },
  };
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url === "/api/fulfillment") return json({ items: [allocation] });
    if (url === "/api/fulfillment/tasks/task-3") {
      taskUpdate = JSON.parse(String(init?.body));
      return json({
        ...allocation,
        status: "BLOCKED",
        task: {
          ...allocation.task,
          status: "BLOCKED",
          reason: "Thiếu 1 chai khi kiểm đếm",
        },
      });
    }
    throw new Error(`Unexpected fetch ${url}`);
  };

  render(<FulfillmentPage role="WAREHOUSE_STAFF" userId="staff-1" />);
  fireEvent.change(await screen.findByLabelText("Lý do sai lệch HN"), {
    target: { value: "Thiếu 1 chai khi kiểm đếm" },
  });
  fireEvent.click(screen.getByRole("button", { name: /báo sai lệch/i }));
  await waitFor(() =>
    assert.deepEqual(taskUpdate, {
      action: "report",
      reason: "Thiếu 1 chai khi kiểm đếm",
    }),
  );
  assert.ok(await screen.findByText(/có sai lệch/i));
});

test("coordinator có thể bỏ gán kho cho nhân viên", async () => {
  let assignment: unknown;
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url === "/api/orders?page=1&page_size=100&status=CONFIRMED")
      return json({
        items: [],
        pagination: {
          page: 1,
          page_size: 100,
          total_items: 0,
          total_pages: 0,
        },
      });
    if (url === "/api/warehouses?page=1&page_size=100")
      return json({
        items: warehouses,
        pagination: { page: 1, page_size: 100, total_items: 2, total_pages: 1 },
      });
    if (url === "/api/fulfillment/staff")
      return json({
        items: [
          {
            id: "staff-1",
            full_name: "Nhân viên Hà",
            email: "ha@example.test",
            warehouse_id: "warehouse-1",
          },
        ],
      });
    if (url === "/api/fulfillment/staff/staff-1") {
      assignment = JSON.parse(String(init?.body));
      return json({
        id: "staff-1",
        full_name: "Nhân viên Hà",
        email: "ha@example.test",
        warehouse_id: null,
      });
    }
    throw new Error(`Unexpected fetch ${url}`);
  };

  render(<FulfillmentPage role="COORDINATOR" userId="coordinator-1" />);
  const warehouseSelect = await screen.findByLabelText(
    "Kho làm việc của Nhân viên Hà",
  );
  fireEvent.change(warehouseSelect, { target: { value: "" } });
  fireEvent.click(screen.getByRole("button", { name: /lưu kho/i }));

  await waitFor(() => assert.deepEqual(assignment, { warehouse_id: null }));
  assert.ok(await screen.findByText(/đã cập nhật kho làm việc/i));
});

test("TC-042 tải lại giữ đúng đơn và người nhận, kiểm tra lại điều kiện khi quay lại tab", async () => {
  const people = [
    { id: "old", full_name: "Ca trước", email: "kho1", warehouse_id: "hn" },
    { id: "next", full_name: "Ca sau", email: "kho2", warehouse_id: "hn" },
    { id: "other", full_name: "Kho khác", email: "kho3", warehouse_id: "hcm" },
  ];
  const orders = [
    { ...order, id: "first", order_code: "dh-lh" },
    { ...order, id: "second", order_code: "dh-ca" },
  ];
  let active = people;
  let recipient = people[0];
  let writes = 0;
  let version = 1;
  function allocation(item: typeof order) {
    const person = item.id === "first" ? people[1] : recipient;
    return {
      id: item.id, order_id: item.id, order_code: item.order_code, warehouse_id: "hn",
      warehouse_name: "Kho A", warehouse_code: "HN", items: [], status: "HELD",
      task: { id: "task-" + item.id, version, status: "READY", assignee_id: person.id, assignee_name: person.full_name },
    };
  }
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url.startsWith("/api/orders?")) return json({ items: orders });
    if (url.startsWith("/api/warehouses?")) return json({ items: warehouses });
    if (url === "/api/fulfillment/staff") return json({ items: active });
    for (const item of orders) {
      if (url === "/api/orders/" + item.id) return json(item);
      if (url === "/api/orders/" + item.id + "/availability") return json({ order_id: item.id, warehouses: [] });
      if (url === "/api/fulfillment?order_id=" + item.id) return json({ items: [allocation(item)] });
    }
    if (url === "/api/fulfillment/tasks/task-second") {
      assert.deepEqual(JSON.parse(String(init?.body)), { action: "transfer", assignee_id: "next", reason: "Đổi ca" });
      writes++;
      recipient = people[1];
      version++;
      return json(allocation(orders[1]));
    }
    throw new Error("Unexpected request " + url);
  };
  const mount = () => render(<FulfillmentPage role="COORDINATOR" userId="co" />);
  const select = () => screen.getByLabelText("Người nhận chuyển giao HN") as HTMLSelectElement;
  const reason = () => screen.getByLabelText("Lý do chuyển giao HN") as HTMLInputElement;
  const send = () => fireEvent.click(screen.getByText("Chuyển giao nhiệm vụ"));
  mount();
  await screen.findByText(/Người phụ trách: Ca sau/);
  fireEvent.change(screen.getByLabelText("Đơn hàng đã xác nhận"), { target: { value: "second" } });
  await screen.findByText(/Người phụ trách: Ca trước/);
  assert.deepEqual(Array.from(select().options, (o) => o.text), ["Chọn người nhận mới", "Ca sau (kho2)"]);
  fireEvent.change(select(), { target: { value: "next" } });
  send();
  await screen.findByText("Hãy nhập lý do cụ thể.");
  fireEvent.change(reason(), { target: { value: "Đổi ca" } });
  cleanup();
  mount();
  await screen.findByText(/Người phụ trách: Ca trước/);
  assert.equal((screen.getByLabelText("Đơn hàng đã xác nhận") as HTMLSelectElement).value, "second");
  assert.equal(select().value, "next");
  assert.equal(reason().value, "Đổi ca");
  assert.equal(writes, 0);
  active = [people[0], people[2]];
  fireEvent(window, new Event("focus"));
  await screen.findByText(/chưa có nhân viên khác đang hoạt động/);
  assert.ok(!screen.queryByText("Chuyển giao nhiệm vụ"));
  active = people;
  fireEvent(window, new Event("focus"));
  await screen.findByLabelText("Người nhận chuyển giao HN");
  assert.equal(select().value, "");
  fireEvent.change(select(), { target: { value: "next" } });
  send();
  await screen.findByText(/Đã chuyển giao nhiệm vụ đơn dh-ca cho Ca sau \(kho2\)/);
  assert.equal(writes, 1);
  assert.equal(reason().value, "");
  fireEvent.change(reason(), { target: { value: "Lần tiếp theo" } });
  assert.equal(reason().value, "Lần tiếp theo");
  version++;
  cleanup();
  mount();
  await screen.findByText(/Người phụ trách: Ca sau/);
  assert.equal(reason().value, "");
  assert.equal(select().value, "");
  assert.equal((screen.getByLabelText("Đơn hàng đã xác nhận") as HTMLSelectElement).value, "second");
  assert.equal(writes, 1);
});

test("TC-042 giữ tên tài khoản và nhãn đã khóa sau khi khóa nhân viên, đồng bộ đơn xác nhận mới khi focus", async () => {
  const people = [
    { id: "old", full_name: "Ca trước", email: "kho1", warehouse_id: "hn" },
    { id: "next", full_name: "Ca sau", email: "kho2", warehouse_id: "hn" },
  ];
  let confirmedOrders = [{ ...order, id: "first", order_code: "dh-ca" }];
  let active = people;
  let oldActive = true;
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.startsWith("/api/orders?")) return json({ items: confirmedOrders });
    if (url.startsWith("/api/warehouses?")) return json({ items: warehouses });
    if (url === "/api/fulfillment/staff") return json({ items: active });
    if (url === "/api/orders/first") return json(confirmedOrders[0]);
    if (url === "/api/orders/first/availability") return json({ order_id: "first", warehouses: [] });
    if (url === "/api/fulfillment?order_id=first") {
      return json({
        items: [{
          id: "alloc-1", order_id: "first", order_code: "dh-ca", warehouse_id: "hn",
          warehouse_name: "Kho A", warehouse_code: "HN", items: [], status: "HELD",
          task: {
            id: "task-1", version: 3, status: "IN_PROGRESS",
            assignee_id: "old", assignee_name: "Ca trước",
            assignee_username: "kho1", assignee_active: oldActive,
          },
        }],
      });
    }
    throw new Error("Unexpected request " + url);
  };

  render(<FulfillmentPage role="COORDINATOR" userId="co" />);
  await screen.findByText(/Người phụ trách: Ca trước \(kho1\)/);

  active = [people[1]];
  oldActive = false;
  confirmedOrders = [...confirmedOrders, { ...order, id: "new-ord", order_code: "dh-xn" }];
  fireEvent(window, new Event("focus"));

  await screen.findByText(/Người phụ trách: Ca trước \(kho1\) \(đã khóa\)/);
  await waitFor(() => {
    const opts = Array.from(
      (screen.getByLabelText("Đơn hàng đã xác nhận") as HTMLSelectElement).options,
      (o) => o.text,
    );
    assert.ok(opts.includes("dh-xn"));
  });
});
