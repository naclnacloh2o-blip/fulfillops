import { JSDOM } from "jsdom";
import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import React from "react";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost:5173/reconciliation",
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
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const { render, screen, fireEvent, cleanup, waitFor } =
  await import("@testing-library/react");
const { DeliveryResultForm, ReconciliationPage } =
  await import("../src/features/reconciliation/ReconciliationPage");

afterEach(() => cleanup());

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const line = (id: string, code: string) => ({
  allocation_item_id: id,
  order_item_id: id,
  product_code: code,
  product_name: `Sản phẩm ${code}`,
  unit: "cai",
  quantity: 1,
});

test("TC-052 records partial delivery for two one-unit lines", async () => {
  let payload: { lines: Array<Record<string, unknown>> } | undefined;
  let idempotencyKey = "";
  globalThis.fetch = async (_input, init) => {
    payload = JSON.parse(String(init?.body));
    idempotencyKey = new Headers(init?.headers).get("Idempotency-Key") ?? "";
    return json({
      delivery_attempt_id: "attempt-1",
      shipment_status: "RESULT_RECORDED",
      outcome: "PARTIAL",
      reported_at: "2026-12-12T00:00:00.000Z",
    });
  };
  render(
    <DeliveryResultForm
      shipment={{
        id: "shipment-1",
        status: "HANDED_OVER",
        tracking_code: "VD-1",
        allocation_id: "allocation-1",
        order_id: "order-1",
        order_code: "DH-1",
        warehouse_id: "warehouse-1",
        warehouse_code: "KHO-A",
        carrier_id: "carrier-1",
        carrier_code: "DTV-1",
        carrier_name: "Đối tác 1",
        delivery_note: null,
        version: 1,
        created_at: "2026-12-12T00:00:00.000Z",
        handover_due_at: "2026-12-12T00:00:00.000Z",
        handover_overdue: false,
        evaluation_instant: "2026-12-12T00:00:00.000Z",
        order_expected_delivery_at: null,
        handed_over_at: "2026-12-12T00:00:00.000Z",
        demo: true,
        lines: [line("line-a", "SP-A"), line("line-b", "SP-B")],
      }}
    />,
  );
  fireEvent.change(screen.getByLabelText("Số khách nhận SP-B"), {
    target: { value: "0" },
  });
  fireEvent.change(screen.getByLabelText("Lý do chưa giao SP-B"), {
    target: { value: "Khách từ chối" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Xác nhận kết quả" }));
  await screen.findByText(/Đã ghi kết quả Giao một phần/);
  assert.ok(idempotencyKey.length >= 8);
  assert.deepEqual(payload?.lines, [
    { allocation_item_id: "line-a", delivered_quantity: 1 },
    {
      allocation_item_id: "line-b",
      delivered_quantity: 0,
      reason: "Khách từ chối",
    },
  ]);
});

test("TC-054 warehouse page separates good and damaged returned quantities", async () => {
  const writes: unknown[] = [];
  globalThis.fetch = async (input, init) => {
    if (!init?.method || init.method === "GET")
      return json({
        items: [
          {
            delivery_attempt_id: "attempt-1",
            allocation_id: "allocation-1",
            tracking_code: "VD-1",
            order_code: "DH-1",
            warehouse_code: "KHO-A",
            lines: [
              {
                allocation_item_id: "line-a",
                product_code: "SP-A",
                product_name: "Sản phẩm A",
                outstanding_quantity: 2,
              },
            ],
          },
        ],
      });
    writes.push(JSON.parse(String(init.body)));
    return json({ return_receipt_id: "receipt-1" }, 201);
  };
  render(<ReconciliationPage role="WAREHOUSE_STAFF" />);
  await screen.findByText("DH-1");
  fireEvent.change(screen.getByLabelText("Hàng tốt SP-A"), { target: { value: "1" } });
  fireEvent.change(screen.getByLabelText("Hàng hỏng SP-A"), { target: { value: "1" } });
  fireEvent.change(screen.getByLabelText("Lý do hỏng SP-A"), { target: { value: "Vỡ bao bì" } });
  fireEvent.click(screen.getByRole("button", { name: "Xác nhận thực nhận" }));
  await waitFor(() => assert.equal(writes.length, 1));
  assert.deepEqual(writes[0], {
    delivery_attempt_id: "attempt-1",
    lines: [
      {
        allocation_item_id: "line-a",
        eligible_quantity: 1,
        damaged_quantity: 1,
        damage_reason: "Vỡ bao bì",
      },
    ],
  });
});
