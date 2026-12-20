import { JSDOM } from "jsdom";
import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import React from "react";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost:5173/imports" });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, location: dom.window.location, Event: dom.window.Event });
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const { render, screen, fireEvent, cleanup, waitFor } = await import("@testing-library/react");
const { OrderCsvImportPage } = await import("../src/features/orders/OrderCsvImportPage");
const { OrdersPage } = await import("../src/features/orders/OrdersPage");

afterEach(() => cleanup());

test("TC-037 CSV: hiển thị import_batch_id và mở đúng danh sách đơn", async () => {
  let selectedBatch: string | undefined;
  globalThis.fetch = async () => new Response(JSON.stringify({ created_order_count: 2, created_item_count: 3, status: "DRAFT", import_batch_id: "11111111-1111-4111-8111-111111111111" }), { status: 201, headers: { "Content-Type": "application/json" } });
  render(<OrderCsvImportPage onNavigateOrders={(batchId) => { selectedBatch = batchId; }} />);
  assert.ok(screen.getByText("order_code,recipient_name,recipient_phone,delivery_address,product_code,quantity"));
  assert.ok(screen.getByText(/Mẫu 5 cột cũ/i));
  const file = new File(["order_code,recipient_name,delivery_address,product_code,quantity"], "orders.csv", { type: "text/csv" });
  fireEvent.change(screen.getByLabelText(/chọn file csv/i), { target: { files: [file] } });
  fireEvent.click(screen.getByRole("button", { name: /nhập đơn nháp/i }));
  assert.ok(await screen.findByText(/11111111-1111-4111-8111-111111111111/));
  fireEvent.click(screen.getByRole("button", { name: /xem các đơn nháp vừa tạo/i }));
  assert.equal(selectedBatch, "11111111-1111-4111-8111-111111111111");
});

test("QD-01 điều phối viên chỉ sửa trường liên hệ đã đổi trước bàn giao", async () => {
  const detail = {
    id: "11111111-1111-4111-8111-111111111111",
    order_code: "DH-QD01",
    recipient_name: "Khách cũ",
    delivery_address: "Địa chỉ cũ",
    recipient_phone: null,
    expected_delivery_at: null,
    status: "CONFIRMED",
    created_by: "coordinator-1",
    confirmed_at: "2026-12-13T01:00:00.000Z",
    cancelled_at: null,
    created_at: "2026-12-13T00:00:00.000Z",
    updated_at: "2026-12-13T01:00:00.000Z",
    version: 4,
    item_type_count: 1,
    order_total_vnd: "100000",
    can_edit_contact: true,
    items: [{
      id: "item-1",
      product_id: "product-1",
      product_code_snapshot: "AO-01",
      product_name_snapshot: "Áo",
      unit_snapshot: "cai",
      quantity: 10,
      unit_price_vnd_snapshot: "10000",
      unit_weight_kg_snapshot: null,
      line_total_vnd: "100000",
    }],
  };
  let patchBody: Record<string, unknown> | undefined;
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url === "/api/products?page=1&page_size=100") {
      return new Response(JSON.stringify({
        items: [],
        pagination: { page: 1, page_size: 100, total_items: 0, total_pages: 0 },
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (url === "/api/orders?page=1&page_size=20") {
      return new Response(JSON.stringify({
        items: [detail],
        pagination: { page: 1, page_size: 20, total_items: 1, total_pages: 1 },
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (url === `/api/orders/${detail.id}` && init?.method === "PATCH") {
      patchBody = JSON.parse(String(init.body)) as Record<string, unknown>;
      return new Response(JSON.stringify({
        ...detail,
        delivery_address: patchBody.delivery_address,
        version: 5,
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (url === `/api/orders/${detail.id}`) {
      return new Response(JSON.stringify(detail), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    throw new Error(`Unexpected request: ${url}`);
  };

  render(<OrdersPage role="COORDINATOR" />);
  fireEvent.click(await screen.findByRole("button", { name: "Chi tiết" }));
  fireEvent.click(await screen.findByRole("button", { name: "✎ Sửa địa chỉ / điện thoại" }));

  assert.equal((screen.getByLabelText(/Mã đơn hàng/) as HTMLInputElement).disabled, true);
  assert.equal((screen.getByLabelText(/Tên người nhận/) as HTMLInputElement).disabled, true);
  assert.equal((screen.getByRole("button", { name: "Gợi ý mã" }) as HTMLButtonElement).disabled, true);
  assert.equal(screen.queryByLabelText(/Hẹn giao/), null);
  assert.equal(screen.queryByLabelText("Sản phẩm dòng 1"), null);

  fireEvent.change(screen.getByLabelText(/Địa chỉ giao hàng/), {
    target: { value: "Địa chỉ mới" },
  });
  fireEvent.click(screen.getByRole("button", { name: /Lưu cập nhật đơn/ }));

  await screen.findByText(
    "Đã cập nhật địa chỉ và điện thoại trước khi bàn giao cho bên vận chuyển.",
  );
  await waitFor(() => assert.ok(patchBody));
  assert.deepEqual(patchBody, {
    delivery_address: "Địa chỉ mới",
    expected_version: 4,
  });
});

test("QD-01 ẩn thao tác sửa liên hệ sau khi đã bàn giao", async () => {
  const detail = {
    id: "22222222-2222-4222-8222-222222222222",
    order_code: "DH-LOCKED",
    recipient_name: "Khách đã bàn giao",
    delivery_address: "Hà Nội",
    recipient_phone: "0900000000",
    expected_delivery_at: null,
    status: "CONFIRMED",
    created_by: "coordinator-1",
    confirmed_at: "2026-12-13T01:00:00.000Z",
    cancelled_at: null,
    created_at: "2026-12-13T00:00:00.000Z",
    updated_at: "2026-12-13T02:00:00.000Z",
    version: 5,
    item_type_count: 1,
    order_total_vnd: "10000",
    can_edit_contact: false,
    items: [{
      id: "item-2",
      product_id: "product-2",
      product_code_snapshot: "AO-02",
      product_name_snapshot: "Áo khác",
      unit_snapshot: "cai",
      quantity: 1,
      unit_price_vnd_snapshot: "10000",
      unit_weight_kg_snapshot: null,
      line_total_vnd: "10000",
    }],
  };
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url === "/api/products?page=1&page_size=100") {
      return new Response(JSON.stringify({
        items: [],
        pagination: { page: 1, page_size: 100, total_items: 0, total_pages: 0 },
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (url === "/api/orders?page=1&page_size=20") {
      return new Response(JSON.stringify({
        items: [detail],
        pagination: { page: 1, page_size: 20, total_items: 1, total_pages: 1 },
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (url === `/api/orders/${detail.id}`) {
      return new Response(JSON.stringify(detail), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url === `/api/transport/orders/${detail.id}/progress`) {
      return new Response(JSON.stringify({
        order_id: detail.id,
        status: "CONFIRMED",
        fulfillment_status: "IN_TRANSIT",
        items: [{
          order_item_id: "item-2",
          product_code: "AO-02",
          ordered_quantity: 1,
          delivered_quantity: 0,
        }],
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    throw new Error(`Unexpected request: ${url}`);
  };

  render(<OrdersPage role="COORDINATOR" />);
  fireEvent.click(await screen.findByRole("button", { name: "Chi tiết" }));
  await screen.findByText("Mã đơn: DH-LOCKED");
  assert.equal(screen.queryByRole("button", { name: /Sửa địa chỉ/ }), null);
  assert.equal(screen.queryByRole("button", { name: /Hủy đơn/ }), null);
  fireEvent.click(screen.getByRole("button", { name: "Tiến độ xử lý" }));
  await screen.findByText("Đang vận chuyển");
});

test("Mã đơn: gợi ý đến muộn không ghi đè mã người dùng đã nhập", async () => {
  let resolveSuggestion!: (response: Response) => void;
  const suggestionResponse = new Promise<Response>((resolve) => {
    resolveSuggestion = resolve;
  });

  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url === "/api/products?page=1&page_size=100") {
      return new Response(JSON.stringify({
        items: [],
        pagination: { page: 1, page_size: 100, total_items: 0, total_pages: 0 },
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (url === "/api/orders?page=1&page_size=20") {
      return new Response(JSON.stringify({
        items: [],
        pagination: { page: 1, page_size: 20, total_items: 0, total_pages: 0 },
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (url === "/api/orders/suggest-code") {
      return suggestionResponse;
    }
    throw new Error(`Unexpected request: ${url}`);
  };

  render(<OrdersPage role="COORDINATOR" />);
  fireEvent.click(await screen.findByRole("button", { name: "+ Tạo đơn thủ công" }));

  const codeInput = screen.getByLabelText(/Mã đơn hàng/) as HTMLInputElement;
  fireEvent.change(codeInput, { target: { value: "qa-user-entered" } });
  resolveSuggestion(new Response(
    JSON.stringify({ order_code: "dh-late-suggestion" }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  ));

  await waitFor(() => assert.equal(codeInput.value, "qa-user-entered"));
});

test("Mã đơn: phản hồi cũ không áp dụng sau khi đóng và mở lại form", async () => {
  const suggestionResolvers: Array<(response: Response) => void> = [];
  let suggestionRequestCount = 0;

  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url === "/api/products?page=1&page_size=100") {
      return new Response(JSON.stringify({
        items: [],
        pagination: { page: 1, page_size: 100, total_items: 0, total_pages: 0 },
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (url === "/api/orders?page=1&page_size=20") {
      return new Response(JSON.stringify({
        items: [],
        pagination: { page: 1, page_size: 20, total_items: 0, total_pages: 0 },
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (url === "/api/orders/suggest-code") {
      suggestionRequestCount += 1;
      return new Promise<Response>((resolve) => suggestionResolvers.push(resolve));
    }
    throw new Error(`Unexpected request: ${url}`);
  };

  render(<OrdersPage role="COORDINATOR" />);
  fireEvent.click(await screen.findByRole("button", { name: "+ Tạo đơn thủ công" }));
  await waitFor(() => assert.equal(suggestionRequestCount, 1));
  fireEvent.click(screen.getByRole("button", { name: "Đóng" }));

  fireEvent.click(screen.getByRole("button", { name: "+ Tạo đơn thủ công" }));
  await waitFor(() => assert.equal(suggestionRequestCount, 2));
  suggestionResolvers[0](new Response(
    JSON.stringify({ order_code: "dh-old-request" }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  ));
  await waitFor(() => assert.equal(
    (screen.getByLabelText(/Mã đơn hàng/) as HTMLInputElement).value,
    "",
  ));

  suggestionResolvers[1](new Response(
    JSON.stringify({ order_code: "dh-new-request" }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  ));
  await waitFor(() => assert.equal(
    (screen.getByLabelText(/Mã đơn hàng/) as HTMLInputElement).value,
    "dh-new-request",
  ));
});
