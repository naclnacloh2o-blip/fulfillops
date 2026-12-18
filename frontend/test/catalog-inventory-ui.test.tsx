import { JSDOM } from "jsdom";
import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import React from "react";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost:5173/products",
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
const { CatalogInventoryPage } =
  await import("../src/features/catalog/CatalogInventoryPage");

const json = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), {
    status,
    headers: { "Content-Type": "application/json" },
  });
const page = (items: unknown[]) => ({
  items,
  pagination: {
    page: 1,
    page_size: 20,
    total_items: items.length,
    total_pages: 1,
  },
});

afterEach(() => cleanup());

test("TC-006: nhân viên kho tra cứu danh mục không có cột giá", async () => {
  globalThis.fetch = async () => json(page([{
    id: "p1", product_code: "SP-01", name: "Bàn phím", unit: "cai",
    unit_weight_kg: null, active: true,
  }]));
  render(<CatalogInventoryPage mode="products" role="WAREHOUSE_STAFF" />);
  assert.ok(await screen.findByText("SP-01"));
  assert.equal(screen.queryByRole("columnheader", { name: "Đơn giá niêm yết" }), null);
});

test("TC-036 catalog: điều phối viên tìm kiếm, tạo và vô hiệu hóa sản phẩm", async () => {
  const requests: Array<{ path: string; method: string; body?: unknown }> = [];
  globalThis.fetch = async (input, init) => {
    const path = String(input);
    const method = init?.method ?? "GET";
    requests.push({
      path,
      method,
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    });
    if (method === "POST")
      return json({
        id: "p2",
        product_code: "SP-02",
        name: "Chuột",
        unit: "cai",
        current_unit_price_vnd: "100000",
        unit_weight_kg: null,
        active: true,
      });
    if (method === "PATCH")
      return json({
        id: "p1",
        product_code: "SP-01",
        name: "Bàn phím",
        unit: "cai",
        current_unit_price_vnd: "250000",
        unit_weight_kg: null,
        active: false,
      });
    return json(
      page([
        {
          id: "p1",
          product_code: "SP-01",
          name: "Bàn phím",
          unit: "cai",
          current_unit_price_vnd: "250000",
          unit_weight_kg: null,
          active: true,
        },
      ]),
    );
  };
  render(<CatalogInventoryPage mode="products" role="COORDINATOR" />);
  assert.ok(await screen.findByText("SP-01"));
  fireEvent.change(screen.getByLabelText("Tìm sản phẩm"), {
    target: { value: "ban phim" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Tìm" }));
  await waitFor(() =>
    assert.ok(requests.some((r) => r.path.includes("q=ban+phim"))),
  );
  fireEvent.click(screen.getByRole("button", { name: /thêm sản phẩm/i }));
  fireEvent.change(screen.getByLabelText("Mã sản phẩm"), {
    target: { value: "SP-02" },
  });
  fireEvent.change(screen.getByLabelText("Tên sản phẩm"), {
    target: { value: "Chuột" },
  });
  fireEvent.change(screen.getByLabelText("Đơn giá VND"), {
    target: { value: "100000" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Lưu sản phẩm" }));
  await waitFor(() =>
    assert.ok(
      requests.some((r) => r.method === "POST" && r.path === "/api/products"),
    ),
  );
  fireEvent.click(screen.getByRole("button", { name: /vô hiệu hóa SP-01/i }));
  await waitFor(() =>
    assert.ok(
      requests.some(
        (r) =>
          r.method === "PATCH" &&
          (r.body as { active?: boolean }).active === false,
      ),
    ),
  );
});

test("TC-036 inventory: phân biệt 0/unknown và gửi optimistic version", async () => {
  const puts: unknown[] = [];
  globalThis.fetch = async (input, init) => {
    const path = String(input);
    if (init?.method === "PUT") {
      puts.push(JSON.parse(String(init.body)));
      return json({
        id: "i1",
        warehouse_id: "w1",
        product_id: "p1",
        product_code: "SP-01",
        product_name: "Bàn phím",
        unit: "cai",
        quantity: 4,
        reserved_quantity: 0,
        version: 4,
      });
    }
    if (path.startsWith("/api/warehouses?"))
      return json(
        page([
          {
            id: "w1",
            warehouse_code: "KHO-01",
            name: "Kho chính",
            address: "Hà Nội",
            active: true,
          },
        ]),
      );
    if (path.startsWith("/api/products"))
      return json(
        page([
          {
            id: "p1",
            product_code: "SP-01",
            name: "Bàn phím",
            unit: "cai",
            current_unit_price_vnd: "250000",
            unit_weight_kg: null,
            active: true,
          },
          {
            id: "p2",
            product_code: "SP-02",
            name: "Chuột",
            unit: "cai",
            current_unit_price_vnd: "100000",
            unit_weight_kg: null,
            active: true,
          },
        ]),
      );
    return json({
      ...page([
        {
          id: "i1",
          warehouse_id: "w1",
          product_id: "p1",
          product_code: "SP-01",
          product_name: "Bàn phím",
          unit: "cai",
          quantity: 0,
          reserved_quantity: 0,
          version: 3,
        },
      ]),
      inventory_status: "KNOWN",
    });
  };
  render(<CatalogInventoryPage mode="inventory" role="COORDINATOR" />);
  assert.ok(await screen.findByText(/0 \(đã ghi nhận\)/i));
  fireEvent.change(screen.getByLabelText("Sản phẩm cần cập nhật"), {
    target: { value: "p1" },
  });
  assert.ok(await screen.findByText(/Tồn đã ghi nhận: 0 · Phiên bản #3/i));
  fireEvent.change(screen.getByLabelText("Số lượng tồn mới"), {
    target: { value: "4" },
  });
  fireEvent.change(screen.getByLabelText("Lý do kiểm kê"), {
    target: { value: "Kiểm kê cuối ca" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Cập nhật tồn kho" }));
  await waitFor(() =>
    assert.deepEqual(puts[0], { quantity: 4, expected_version: 3, reason: "Kiểm kê cuối ca" }),
  );
  fireEvent.change(screen.getByLabelText("Sản phẩm cần cập nhật"), {
    target: { value: "p2" },
  });
  assert.ok(await screen.findByText(/chưa ghi nhận tồn kho/i));
});

test("TC-024 inventory: lọc lịch sử theo loại và ngày, giữ bộ lọc khi phân trang", async () => {
  const movementPaths: string[] = [];
  globalThis.fetch = async (input) => {
    const path = String(input);
    if (path.includes("/movements?")) {
      movementPaths.push(path);
      const requestUrl = new URL(path, "http://localhost");
      const requestedPage = Number(requestUrl.searchParams.get("page") ?? 1);
      return json({
        items: [{
          id: "m1",
          movement_type: "ADJUST",
          before_on_hand: 10,
          delta_on_hand: 2,
          after_on_hand: 12,
          before_reserved: 0,
          delta_reserved: 0,
          after_reserved: 0,
          reason: "Kiểm kê",
          actor_id: "u1",
          created_at: "2026-03-01T10:00:00.000Z",
          reference_type: "MANUAL",
        }],
        pagination: {
          page: requestedPage,
          page_size: 20,
          total_items: 21,
          total_pages: 2,
        },
      });
    }
    if (path.startsWith("/api/warehouses?"))
      return json(page([{
        id: "w1", warehouse_code: "KHO-01", name: "Kho chính",
        address: "Hà Nội", active: true,
      }]));
    if (path.startsWith("/api/products"))
      return json(page([{
        id: "p1", product_code: "SP-01", name: "Bàn phím", unit: "cai",
        current_unit_price_vnd: "250000", unit_weight_kg: null, active: true,
      }]));
    return json({
      ...page([{
        id: "i1", warehouse_id: "w1", product_id: "p1",
        product_code: "SP-01", product_name: "Bàn phím", unit: "cai",
        quantity: 12, reserved_quantity: 0, version: 2,
      }]),
      inventory_status: "KNOWN",
    });
  };

  render(<CatalogInventoryPage mode="inventory" role="COORDINATOR" />);
  fireEvent.change(await screen.findByLabelText("Sản phẩm cần cập nhật"), {
    target: { value: "p1" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Xem lịch sử biến động" }));
  assert.ok(await screen.findByText(/Ghi chú: Kiểm kê/));

  fireEvent.change(screen.getByLabelText("Loại biến động"), {
    target: { value: "ADJUST" },
  });
  fireEvent.change(screen.getByLabelText("Từ ngày"), {
    target: { value: "2026-03-03" },
  });
  fireEvent.change(screen.getByLabelText("Đến ngày"), {
    target: { value: "2026-03-02" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Lọc lịch sử" }));
  assert.ok(await screen.findByText("Ngày bắt đầu không được sau ngày kết thúc."));
  assert.equal(movementPaths.length, 1);

  fireEvent.change(screen.getByLabelText("Từ ngày"), {
    target: { value: "2026-03-01" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Lọc lịch sử" }));

  await waitFor(() => assert.equal(movementPaths.length, 2));
  const appliedUrl = new URL(movementPaths[1], "http://localhost");
  assert.equal(appliedUrl.searchParams.get("movement_type"), "ADJUST");
  assert.equal(appliedUrl.searchParams.get("from"), "2026-02-28T17:00:00.000Z");
  assert.equal(appliedUrl.searchParams.get("to"), "2026-03-02T17:00:00.000Z");

  fireEvent.click(screen.getByRole("button", { name: "Cũ hơn →" }));
  await waitFor(() => assert.equal(movementPaths.length, 3));
  const nextPageUrl = new URL(movementPaths[2], "http://localhost");
  assert.equal(nextPageUrl.searchParams.get("page"), "2");
  assert.equal(nextPageUrl.searchParams.get("movement_type"), "ADJUST");
  assert.equal(nextPageUrl.searchParams.get("from"), "2026-02-28T17:00:00.000Z");
  assert.equal(nextPageUrl.searchParams.get("to"), "2026-03-02T17:00:00.000Z");
});

