import { JSDOM } from "jsdom";
import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import React from "react";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost:5173/imports" });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, location: dom.window.location, Event: dom.window.Event });
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const { render, screen, fireEvent, cleanup, waitFor, act } = await import("@testing-library/react");
const { OrderCsvImportPage } = await import("../src/features/orders/OrderCsvImportPage");
const { OrdersPage } = await import("../src/features/orders/OrdersPage");

afterEach(() => cleanup());

test("Sprint 1 TC-037 CSV: hiển thị import_batch_id và mở đúng danh sách đơn", async () => {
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
  const detail = contactOrder();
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

  fireEvent.change(screen.getByLabelText(/Lý do sửa đơn/), {
    target: { value: "Lý do cũ" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Đóng" }));
  fireEvent.click(screen.getByRole("button", { name: "✎ Sửa địa chỉ / điện thoại" }));
  assert.equal(
    (screen.getByLabelText(/Lý do sửa đơn/) as HTMLInputElement).value,
    "",
  );

  fireEvent.change(screen.getByLabelText(/Địa chỉ giao hàng/), {
    target: { value: "Địa chỉ mới" },
  });
  assert.equal(
    (screen.getByRole("button", {
      name: /Lưu cập nhật đơn/,
    }) as HTMLButtonElement).disabled,
    true,
  );
  fireEvent.change(screen.getByLabelText(/Lý do sửa đơn/), {
    target: { value: "  Khách cập nhật địa chỉ  " },
  });
  fireEvent.click(screen.getByRole("button", { name: /Lưu cập nhật đơn/ }));

  await screen.findByText(
    "Đã cập nhật địa chỉ và điện thoại trước khi bàn giao cho bên vận chuyển.",
  );
  await waitFor(() => assert.ok(patchBody));
  assert.deepEqual(patchBody, {
    delivery_address: "Địa chỉ mới",
    expected_version: 4,
    reason: "Khách cập nhật địa chỉ",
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
    order_total_vnd: "50000",
    can_edit_contact: false,
    items: [{
      id: "item-2",
      product_id: "product-2",
      product_code_snapshot: "AO-02",
      product_name_snapshot: "Áo khác",
      unit_snapshot: "cai",
      quantity: 5,
      unit_price_vnd_snapshot: "10000",
      unit_weight_kg_snapshot: null,
      line_total_vnd: "50000",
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
        fulfillment_status: "CLOSED_SHORT",
        items: [{
          order_item_id: "item-2",
          product_code: "AO-02",
          ordered_quantity: 5, delivered_quantity: 3, allocated_quantity: 5,
          warehouse_held_quantity: 0, handed_over_quantity: 5, missing_quantity: 2,
          supplemental_in_process_quantity: 0, returned_total_quantity: 1, lost_quantity: 1,
          outside_warehouse_quantity: 0,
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
  await screen.findByText("Đã đóng giao thiếu");
  assert.ok(screen.getByText(/AO-02 · Đã giao 3\/5/));
  assert.ok(screen.getByText(/Đặt 5 · Phân bổ 5 · Đang soạn\/chờ 0 · Đã bàn giao 5/));
  assert.ok(screen.getByText(/Thiếu 2 · Đang bù 0 · Đã hoàn 1 · Mất 1 · Chờ đối soát 0/));
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function mockCodeSuggestions(detail?: Record<string, unknown>) {
  const pending: Array<(response: Response) => void> = [];
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url === "/api/products?page=1&page_size=100") {
      return json({
        items: [],
        pagination: { page: 1, page_size: 100, total_items: 0, total_pages: 0 },
      });
    }
    if (url === "/api/orders?page=1&page_size=20") {
      const items = detail ? [detail] : [];
      return json({
        items,
        pagination: {
          page: 1,
          page_size: 20,
          total_items: items.length,
          total_pages: items.length ? 1 : 0,
        },
      });
    }
    if (url === "/api/orders/suggest-code") {
      return new Promise<Response>((resolve) => pending.push(resolve));
    }
    if (detail && url === `/api/orders/${String(detail.id)}`) {
      return json(detail);
    }
    throw new Error(`Unexpected request: ${url}`);
  };

  // Wait for React to apply each response before checking the input.
  return async (index: number, response: Response) => {
    await waitFor(() => assert.ok(pending[index]));
    await act(async () => pending[index](response));
  };
}

function codeInput() {
  return screen.getByLabelText(/Mã đơn hàng/) as HTMLInputElement;
}

test("Mã đơn: gợi ý đến muộn không ghi đè mã người dùng đã nhập", async () => {
  const respond = mockCodeSuggestions();
  render(<OrdersPage role="COORDINATOR" />);
  fireEvent.click(await screen.findByRole("button", { name: "+ Tạo đơn thủ công" }));
  fireEvent.change(codeInput(), { target: { value: "qa-user-entered" } });

  await respond(0, json({ order_code: "dh-late-suggestion" }));
  assert.equal(codeInput().value, "qa-user-entered");
});

test("Mã đơn: phản hồi cũ không áp dụng sau khi đóng và mở lại form", async () => {
  const respond = mockCodeSuggestions();
  render(<OrdersPage role="COORDINATOR" />);
  fireEvent.click(await screen.findByRole("button", { name: "+ Tạo đơn thủ công" }));
  fireEvent.click(screen.getByRole("button", { name: "Đóng" }));
  fireEvent.click(screen.getByRole("button", { name: "+ Tạo đơn thủ công" }));

  await respond(0, json({ order_code: "dh-old-request" }));
  assert.equal(codeInput().value, "");
  await respond(1, json({ order_code: "dh-new-request" }));
  assert.equal(codeInput().value, "dh-new-request");
});

test("Mã đơn: form tạo mới xóa mã cũ ngay cả khi gợi ý mới gặp lỗi", async () => {
  const respond = mockCodeSuggestions();
  render(<OrdersPage role="COORDINATOR" />);
  fireEvent.click(await screen.findByRole("button", { name: "+ Tạo đơn thủ công" }));
  await respond(0, json({ order_code: "dh-initial" }));
  fireEvent.change(codeInput(), { target: { value: "qa-previous" } });
  fireEvent.click(screen.getByRole("button", { name: "Đóng" }));

  fireEvent.click(screen.getByRole("button", { name: "+ Tạo đơn thủ công" }));
  assert.equal(codeInput().value, "");
  fireEvent.change(codeInput(), { target: { value: "qa-keep-on-error" } });
  await respond(1, json({ message: "Gợi ý tạm lỗi" }, 500));
  assert.equal(codeInput().value, "qa-keep-on-error");
});

test("Mã đơn: không giữ gợi ý trả về khi đang xem chi tiết đơn khác", async () => {
  const detail = {
    id: "33333333-3333-4333-8333-333333333333",
    order_code: "DH-DETAIL",
    recipient_name: "Khách xem chi tiết",
    delivery_address: "Hà Nội",
    recipient_phone: null,
    expected_delivery_at: null,
    status: "DRAFT",
    created_by: "coordinator-1",
    confirmed_at: null,
    cancelled_at: null,
    created_at: "2026-12-20T01:00:00.000Z",
    updated_at: "2026-12-20T01:00:00.000Z",
    version: 1,
    item_type_count: 0,
    order_total_vnd: "0",
    items: [],
  };
  const respond = mockCodeSuggestions(detail);
  render(<OrdersPage role="COORDINATOR" />);
  fireEvent.click(await screen.findByRole("button", { name: "+ Tạo đơn thủ công" }));
  fireEvent.click(await screen.findByRole("button", { name: "Chi tiết" }));
  await screen.findByText("Mã đơn: DH-DETAIL");
  await respond(0, json({ order_code: "dh-from-closed-form" }));

  fireEvent.click(screen.getByRole("button", { name: "+ Tạo đơn thủ công" }));
  assert.equal(codeInput().value, "");
  await respond(1, json({ order_code: "dh-next" }));
  assert.equal(codeInput().value, "dh-next");
});

test("Mã đơn: thử lại sau lỗi gợi ý và giữ mã nhập trong lúc chờ", async () => {
  const respond = mockCodeSuggestions();
  render(<OrdersPage role="COORDINATOR" />);
  fireEvent.click(await screen.findByRole("button", { name: "+ Tạo đơn thủ công" }));
  await respond(0, json({ order_code: "dh-auto" }));
  assert.equal(codeInput().value, "dh-auto");

  const suggest = screen.getByRole("button", { name: "Gợi ý mã" });
  fireEvent.click(suggest);
  await respond(1, json({ message: "Gợi ý tạm lỗi" }, 500));
  assert.match(screen.getByRole("alert").textContent ?? "", /Gợi ý tạm lỗi/);
  assert.equal(codeInput().value, "dh-auto");

  fireEvent.click(suggest);
  await respond(2, json({ order_code: "dh-retry" }));
  assert.equal(codeInput().value, "dh-retry");
  assert.equal(Boolean(screen.queryByRole("alert")), false);

  fireEvent.click(suggest);
  fireEvent.change(codeInput(), { target: { value: "qa-after-manual-click" } });
  await respond(3, json({ order_code: "dh-manual-late" }));
  assert.equal(codeInput().value, "qa-after-manual-click");
});

test("TC-029: chọn kết quả, ngày và xóa lọc khi phản hồi trước về muộn", async () => {
  const urls: string[] = [];
  let resolveOld!: (value: Response) => void;
  const empty = { items: [], pagination: { total_items: 0, total_pages: 0, page: 1, page_size: 20 } };
  globalThis.fetch = async input => {
    const url = String(input);
    if (url.startsWith("/api/orders?")) urls.push(url);
    if (url.includes("expected_delivery_at")) return new Promise<Response>(resolve => { resolveOld = resolve; });
    return json(empty);
  };
  render(<OrdersPage role="COORDINATOR" />);
  fireEvent.change(screen.getByLabelText("Kết quả thực hiện"), { target: { value: "IN_TRANSIT" } });
  fireEvent.change(screen.getByLabelText(/Hạn giao .*Việt Nam/), { target: { value: "2030-08-14" } });
  await waitFor(() => assert.match(urls.at(-1)!, /fulfillment_status=IN_TRANSIT&expected_delivery_at=2030-08-14/));
  fireEvent.click(screen.getByText("Xóa tất cả bộ lọc"));
  await waitFor(() => assert.equal(urls.at(-1), "/api/orders?page=1&page_size=20"));
  await act(async () => resolveOld(json({ message: "Lỗi truy vấn cũ" }, 500)));
  assert.equal(screen.queryByText("Lỗi truy vấn cũ"), null);
});

function contactOrder() {
  return {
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
}

test("TC-029: lưu liên hệ chậm vẫn giữ bộ lọc và đúng dòng đã giao đủ", async () => {
  const detail = contactOrder();
  const delivered = { ...detail, id: "other", order_code: "DH-DONE" };
  const requests: string[] = [];
  let finish!: (response: Response) => void;
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url.startsWith("/api/orders?")) {
      requests.push(url);
      const items = url.includes("fulfillment_status=DELIVERED") ? [delivered] : [detail];
      return json({ items, pagination: { page: 1, page_size: 20, total_items: 1, total_pages: 1 } });
    }
    if (url.startsWith("/api/products?")) return json({ items: [] });
    if (init?.method === "PATCH") return new Promise<Response>((resolve) => { finish = resolve; });
    return json(detail);
  };
  render(<OrdersPage role="COORDINATOR" />);
  fireEvent.click(await screen.findByRole("button", { name: "Chi tiết" }));
  fireEvent.click(await screen.findByRole("button", { name: /Sửa địa chỉ/ }));
  fireEvent.change(screen.getByLabelText(/Địa chỉ giao hàng/), { target: { value: "Địa chỉ mới" } });
  fireEvent.change(screen.getByLabelText(/Lý do sửa đơn/), { target: { value: "Khách đổi nơi nhận" } });
  fireEvent.click(screen.getByRole("button", { name: /Lưu cập nhật đơn/ }));
  await waitFor(() => assert.ok(finish));
  const select = screen.getByLabelText("Kết quả thực hiện") as HTMLSelectElement;
  fireEvent.change(select, { target: { value: "DELIVERED" } });
  await screen.findByRole("cell", { name: delivered.order_code });
  const count = requests.length;
  await act(async () => finish(json({ ...detail, version: 5, delivery_address: "Địa chỉ mới" })));
  await waitFor(() => assert.ok(requests.length > count));
  assert.match(requests.at(-1)!, /fulfillment_status=DELIVERED/);
  assert.equal(select.value, "DELIVERED");
  assert.ok(await screen.findByRole("cell", { name: delivered.order_code }));
  assert.equal(screen.queryByRole("cell", { name: detail.order_code }), null);
});

test("WAREHOUSE_STAFF trên màn hình Đơn hàng thấy mô tả đúng quyền chỉ đọc kho và không có nút kiểm tra đáp ứng/chỉnh sửa", async () => {
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.startsWith("/api/orders?")) {
      return json({
        items: [{ id: "44444444-4444-4444-8444-444444444444", order_code: "DH-WH-01", status: "CONFIRMED", item_type_count: 1 }],
        pagination: { page: 1, page_size: 20, total_items: 1, total_pages: 1 },
      });
    }
    if (url === "/api/orders/44444444-4444-4444-8444-444444444444") {
      return json({
        id: "44444444-4444-4444-8444-444444444444",
        order_code: "DH-WH-01",
        status: "CONFIRMED",
        item_type_count: 1,
        items: [{ product_code_snapshot: "SP-01", product_name_snapshot: "Áo", unit_snapshot: "cai", quantity: 3 }],
      });
    }
    throw new Error(`Unexpected request: ${url}`);
  };

  render(<OrdersPage role="WAREHOUSE_STAFF" />);
  await screen.findByRole("cell", { name: "DH-WH-01" });
  assert.ok(
    screen.getByText(
      "Tra cứu thông tin đơn hàng tối thiểu thuộc kho được phân công (chỉ đọc, ẩn giá tiền và thông tin khách hàng).",
    ),
  );
  assert.equal(screen.queryByText(/kiểm chứng khả năng đáp ứng/i), null);
  assert.equal(screen.queryByRole("button", { name: /Tạo đơn thủ công/i }), null);

  fireEvent.click(screen.getByRole("button", { name: "Chi tiết" }));
  await screen.findByText("Mã đơn: DH-WH-01");
  assert.equal(screen.queryByRole("button", { name: /Kiểm tra khả năng đáp ứng/i }), null);
  assert.equal(screen.queryByRole("button", { name: /Sửa đơn|Sửa địa chỉ/i }), null);
  assert.equal(screen.queryByRole("button", { name: /Hủy đơn/i }), null);
  assert.equal(screen.queryByRole("button", { name: /Lịch sử thay đổi/i }), null);
});
