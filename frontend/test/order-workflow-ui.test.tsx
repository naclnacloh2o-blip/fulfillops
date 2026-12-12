import { JSDOM } from "jsdom";
import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import React from "react";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost:5173/imports" });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, location: dom.window.location, Event: dom.window.Event });
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const { render, screen, fireEvent, cleanup } = await import("@testing-library/react");
const { OrderCsvImportPage } = await import("../src/features/orders/OrderCsvImportPage");

afterEach(() => cleanup());

test("TC-037 CSV: hiển thị import_batch_id và mở đúng danh sách đơn", async () => {
  let selectedBatch: string | undefined;
  globalThis.fetch = async () => new Response(JSON.stringify({ created_order_count: 2, created_item_count: 3, status: "DRAFT", import_batch_id: "11111111-1111-4111-8111-111111111111" }), { status: 201, headers: { "Content-Type": "application/json" } });
  render(<OrderCsvImportPage onNavigateOrders={(batchId) => { selectedBatch = batchId; }} />);
  assert.ok(screen.getByText("order_code,recipient_name,recipient_phone,delivery_address,product_code,quantity"));
  assert.ok(screen.getByText(/File Sprint 2 gồm 5 cột/i));
  const file = new File(["order_code,recipient_name,delivery_address,product_code,quantity"], "orders.csv", { type: "text/csv" });
  fireEvent.change(screen.getByLabelText(/chọn file csv/i), { target: { files: [file] } });
  fireEvent.click(screen.getByRole("button", { name: /nhập đơn nháp/i }));
  assert.ok(await screen.findByText(/11111111-1111-4111-8111-111111111111/));
  fireEvent.click(screen.getByRole("button", { name: /xem các đơn nháp vừa tạo/i }));
  assert.equal(selectedBatch, "11111111-1111-4111-8111-111111111111");
});
