import { JSDOM } from "jsdom";
import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import React from "react";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost:5173/transport",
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
const { TransportPage } =
  await import("../src/features/transport/TransportPage");

afterEach(() => cleanup());

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const vehicle = {
  id: "vehicle-1",
  vehicle_code: "XE-01",
  plate_number: "29A-000.01",
  max_payload_grams: "100000",
  active: true,
  version: 1,
  busy_intervals: [],
};
const driver = {
  id: "driver-1",
  full_name: "Tài xế An",
  username: "driver01",
  license_number: "GPLX-01",
  active: true,
  version: 1,
  busy_intervals: [],
};
const allocation = {
  id: "allocation-1",
  order_id: "order-1",
  order_code: "DH-001",
  warehouse_id: "warehouse-1",
  warehouse_code: "HN",
  items: [
    {
      id: "allocation-item-1",
      product_code: "nuoc-001",
      product_name: "Nước lọc",
      quantity: 5,
      unit: "chai",
      unit_weight_grams: "500",
    },
  ],
};

function trip(status = "DRAFT", version = 1) {
  return {
    id: "trip-1",
    trip_code: "TRIP-001",
    warehouse_id: "warehouse-1",
    warehouse_code: "HN",
    driver_user_id: "driver-1",
    driver_name: "Tài xế An",
    vehicle_id: "vehicle-1",
    vehicle_code: "XE-01",
    plate_number: "29A-000.01",
    max_payload_grams: "100000",
    payload_grams: "2500",
    scheduled_start_at: "2026-12-01T01:00:00.000Z",
    scheduled_end_at: "2026-12-01T03:00:00.000Z",
    status,
    version,
    started_at: status === "IN_TRANSIT" ? "2026-12-01T01:05:00.000Z" : null,
    completed_at: status === "COMPLETED" ? "2026-12-01T02:30:00.000Z" : null,
    allocations: [
      {
        id: "allocation-1",
        order_id: "order-1",
        order_code: "DH-001",
        recipient_name: "Khách thử",
        recipient_phone: "+84 900 000 001",
        delivery_address: "Hà Nội",
        expected_delivery_at: null,
        items: [
          {
            id: "allocation-item-1",
            product_code: "nuoc-001",
            product_name: "Nước lọc",
            unit: "chai",
            quantity: 5,
            delivered_quantity: 0,
            remaining_quantity: 5,
            last_outcome: null,
            last_reason: null,
          },
        ],
      },
    ],
  };
}

test("TC-059 coordinator lập chuyến từ allocation đủ điều kiện", async () => {
  let createPayload: Record<string, unknown> | undefined;
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url === "/api/transport/resources")
      return json({ vehicles: [vehicle], drivers: [driver] });
    if (url === "/api/transport/trips") return json({ items: [] });
    if (url === "/api/warehouses?page=1&page_size=100")
      return json({
        items: [
          {
            id: "warehouse-1",
            warehouse_code: "HN",
            name: "Kho Hà Nội",
            address: "Hà Nội",
            active: true,
          },
        ],
        pagination: { page: 1, page_size: 100, total_items: 1, total_pages: 1 },
      });
    if (url === "/api/transport/eligible-allocations?warehouse_id=warehouse-1")
      return json({ items: [allocation] });
    if (url === "/api/transport/trips" && init?.method === "POST")
      return json(trip(), 201);
    if (url === "/api/transport/trips/trip-1") return json(trip());
    if (url === "/api/transport/trips" && init?.method === "POST") {
      createPayload = JSON.parse(String(init.body));
      return json(trip(), 201);
    }
    throw new Error(`Unexpected fetch ${url} ${init?.method ?? "GET"}`);
  };

  // Keep the POST branch distinguishable from the list request.
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    if (String(input) === "/api/transport/trips" && init?.method === "POST") {
      createPayload = JSON.parse(String(init.body));
      return json(trip(), 201);
    }
    return originalFetch(input, init);
  };

  render(<TransportPage role="COORDINATOR" />);
  fireEvent.change(await screen.findByLabelText("Kho xuất phát"), {
    target: { value: "warehouse-1" },
  });
  fireEvent.change(screen.getByLabelText("Tài xế chuyến"), {
    target: { value: "driver-1" },
  });
  fireEvent.change(screen.getByLabelText("Phương tiện chuyến"), {
    target: { value: "vehicle-1" },
  });
  fireEvent.change(screen.getByLabelText("Thời gian bắt đầu"), {
    target: { value: "2026-12-01T08:00" },
  });
  fireEvent.change(screen.getByLabelText("Thời gian kết thúc"), {
    target: { value: "2026-12-01T10:00" },
  });
  fireEvent.click(await screen.findByLabelText("Chọn lô DH-001"));
  fireEvent.click(screen.getByRole("button", { name: /tạo chuyến nháp/i }));

  await waitFor(() => assert.ok(createPayload));
  assert.deepEqual(createPayload?.allocation_ids, ["allocation-1"]);
  assert.equal(createPayload?.warehouse_id, "warehouse-1");
  assert.match(String(createPayload?.scheduled_start_at), /Z$/);
  assert.ok(await screen.findByText(/đã tạo chuyến nháp/i));
});

test("TC-060 TC-062 coordinator tạo xe và cập nhật hồ sơ tài xế theo version", async () => {
  const writes: { url: string; body: unknown }[] = [];
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url === "/api/transport/resources")
      return json({ vehicles: [], drivers: [driver] });
    if (url === "/api/transport/trips") return json({ items: [] });
    if (url === "/api/warehouses?page=1&page_size=100")
      return json({
        items: [],
        pagination: { page: 1, page_size: 100, total_items: 0, total_pages: 0 },
      });
    if (url === "/api/transport/vehicles") {
      writes.push({ url, body: JSON.parse(String(init?.body)) });
      return json(
        {
          ...vehicle,
          vehicle_code: "XE-02",
          plate_number: "30A-222.22",
          max_payload_grams: "250000",
        },
        201,
      );
    }
    if (url === "/api/transport/drivers/driver-1") {
      writes.push({ url, body: JSON.parse(String(init?.body)) });
      return json({ ...driver, license_number: "GPLX-NEW", version: 2 });
    }
    throw new Error(`Unexpected fetch ${url}`);
  };

  render(<TransportPage role="COORDINATOR" />);
  fireEvent.change(await screen.findByLabelText("Mã xe"), {
    target: { value: "XE-02" },
  });
  fireEvent.change(screen.getByLabelText("Biển số"), {
    target: { value: "30A-222.22" },
  });
  fireEvent.change(screen.getByLabelText("Tải trọng gram"), {
    target: { value: "250000" },
  });
  fireEvent.click(screen.getByRole("button", { name: /thêm phương tiện/i }));
  await waitFor(() => assert.equal(writes.length, 1));
  fireEvent.change(screen.getByLabelText("Giấy phép của Tài xế An"), {
    target: { value: "GPLX-NEW" },
  });
  fireEvent.click(screen.getByRole("button", { name: /lưu tài xế/i }));
  await waitFor(() => assert.equal(writes.length, 2));
  assert.deepEqual(writes[0].body, {
    vehicle_code: "XE-02",
    plate_number: "30A-222.22",
    max_payload_grams: "250000",
  });
  assert.deepEqual(writes[1].body, {
    expected_version: 1,
    license_number: "GPLX-NEW",
    active: true,
  });
});

test("TC-069 TC-070 coordinator sửa, ready và hủy chuyến theo version", async () => {
  const commands: { url: string; body: unknown }[] = [];
  let current = trip("DRAFT", 1);
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url === "/api/transport/resources")
      return json({ vehicles: [vehicle], drivers: [driver] });
    if (url === "/api/transport/trips" && !init?.method)
      return json({ items: [current] });
    if (url === "/api/warehouses?page=1&page_size=100")
      return json({
        items: [
          {
            id: "warehouse-1",
            warehouse_code: "HN",
            name: "Kho Hà Nội",
            address: "Hà Nội",
            active: false,
          },
        ],
        pagination: { page: 1, page_size: 100, total_items: 1, total_pages: 1 },
      });
    if (
      url === "/api/transport/trips/trip-1" &&
      (!init?.method || init.method === "GET")
    )
      return json(current);
    if (
      url ===
      "/api/transport/eligible-allocations?warehouse_id=warehouse-1&trip_id=trip-1"
    )
      return json({ items: [allocation] });
    if (url === "/api/transport/trips/trip-1" && init?.method === "PATCH") {
      commands.push({ url, body: JSON.parse(String(init.body)) });
      current = {
        ...current,
        version: 2,
        scheduled_end_at: "2026-12-01T04:00:00.000Z",
      };
      return json(current);
    }
    if (url.endsWith("/ready")) {
      commands.push({ url, body: JSON.parse(String(init?.body)) });
      current = { ...current, status: "READY", version: 3 };
      return json(current);
    }
    if (url.endsWith("/cancel")) {
      commands.push({ url, body: JSON.parse(String(init?.body)) });
      current = { ...current, status: "CANCELLED", version: 4 };
      return json(current);
    }
    throw new Error(`Unexpected fetch ${url} ${init?.method ?? "GET"}`);
  };

  render(<TransportPage role="COORDINATOR" />);
  fireEvent.click(
    await screen.findByRole("button", { name: /chỉnh kế hoạch/i }),
  );
  assert.match(
    (screen.getByLabelText("Kho xuất phát") as HTMLSelectElement)
      .selectedOptions[0].textContent ?? "",
    /ngừng/i,
  );
  fireEvent.change(screen.getByLabelText("Thời gian kết thúc"), {
    target: { value: "2026-12-01T11:00:00" },
  });
  fireEvent.click(await screen.findByRole("button", { name: /lưu kế hoạch/i }));
  await waitFor(() => assert.equal(commands.length, 1));
  assert.equal(
    (commands[0].body as { expected_version: number }).expected_version,
    1,
  );
  const readyButton = screen.getByRole<HTMLButtonElement>("button", {
    name: /đánh dấu sẵn sàng/i,
  });
  await waitFor(() => assert.equal(readyButton.disabled, false));
  fireEvent.click(readyButton);
  await waitFor(() => assert.equal(commands.length, 2));
  assert.deepEqual(commands[1].body, { expected_version: 2 });
  fireEvent.change(screen.getByLabelText("Lý do hủy chuyến"), {
    target: { value: "Điều chỉnh kế hoạch vận chuyển" },
  });
  const cancelButton = screen.getByRole<HTMLButtonElement>("button", {
    name: /^hủy chuyến$/i,
  });
  await waitFor(() => assert.equal(cancelButton.disabled, false));
  fireEvent.click(cancelButton);
  await waitFor(() => assert.equal(commands.length, 3));
  assert.deepEqual(commands[2].body, {
    expected_version: 3,
    reason: "Điều chỉnh kế hoạch vận chuyển",
  });
});

test("TC-059 driver bắt đầu, báo PARTIAL có idempotency và hoàn tất chuyến", async () => {
  const updates: { url: string; body: unknown; key?: string | null }[] = [];
  let current = trip("READY", 1);
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url === "/api/transport/trips") return json({ items: [current] });
    if (
      url === "/api/transport/trips/trip-1" &&
      (!init?.method || init.method === "GET")
    )
      return json(current);
    if (url.endsWith("/start")) {
      updates.push({ url, body: JSON.parse(String(init?.body)) });
      current = trip("IN_TRANSIT", 2);
      return json(current);
    }
    if (url.endsWith("/delivery-attempts")) {
      updates.push({
        url,
        body: JSON.parse(String(init?.body)),
        key: new Headers(init?.headers).get("Idempotency-Key"),
      });
      current = {
        ...trip("IN_TRANSIT", 3),
        allocations: [
          {
            ...trip("IN_TRANSIT", 3).allocations[0],
            items: [
              {
                ...trip("IN_TRANSIT", 3).allocations[0].items[0],
                delivered_quantity: 2,
                remaining_quantity: 3,
                last_outcome: "PARTIAL",
                last_reason: "Khách chỉ nhận một phần",
              },
            ],
          },
        ],
      };
      return json({ attempt_id: "attempt-1", trip: current }, 201);
    }
    if (url.endsWith("/complete")) {
      updates.push({ url, body: JSON.parse(String(init?.body)) });
      current = {
        ...current,
        status: "COMPLETED",
        version: 4,
        completed_at: "2026-12-01T02:30:00.000Z",
      };
      return json(current);
    }
    throw new Error(`Unexpected fetch ${url}`);
  };

  render(<TransportPage role="DRIVER" />);
  fireEvent.click(
    await screen.findByRole("button", { name: /bắt đầu chuyến/i }),
  );
  assert.ok((await screen.findAllByText(/đang giao/i)).length >= 1);
  fireEvent.change(screen.getByLabelText("Kết quả nuoc-001"), {
    target: { value: "PARTIAL" },
  });
  fireEvent.change(screen.getByLabelText("Số giao nuoc-001"), {
    target: { value: "2" },
  });
  fireEvent.change(screen.getByLabelText("Lý do nuoc-001"), {
    target: { value: "Khách chỉ nhận một phần" },
  });
  const reportButton = screen.getByRole<HTMLButtonElement>("button", {
    name: /ghi kết quả DH-001/i,
  });
  await waitFor(() => assert.equal(reportButton.disabled, false));
  fireEvent.click(reportButton);
  await waitFor(() => assert.equal(updates.length, 2));
  assert.ok(updates[1].key);
  assert.deepEqual(updates[1].body, {
    allocation_id: "allocation-1",
    lines: [
      {
        allocation_item_id: "allocation-item-1",
        outcome: "PARTIAL",
        delivered_quantity: 2,
        reason: "Khách chỉ nhận một phần",
      },
    ],
  });
  const completeButton = screen.getByRole<HTMLButtonElement>("button", {
    name: /hoàn tất chuyến/i,
  });
  await waitFor(() => assert.equal(completeButton.disabled, false));
  fireEvent.click(completeButton);
  await waitFor(() => assert.equal(updates.length, 3));
  assert.deepEqual(updates[2].body, { expected_version: 3 });
  assert.ok((await screen.findAllByText(/hoàn tất/i)).length >= 1);
});
