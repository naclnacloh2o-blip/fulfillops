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

function reconciliationOrder({ outside = 0, supplementStatus = "ISSUED" } = {}) {
  const rootLine = {
    allocation_item_id: "root-line",
    order_item_id: "order-item-1",
    product_code: "SP-A",
    allocated_quantity: 3,
    delivered_quantity: 2,
    returned_eligible_quantity: outside === 0 ? 1 : 0,
    returned_damaged_quantity: 0,
    lost_quantity: 0,
    warehouse_held_quantity: 0,
    in_transit_quantity: 0,
    outside_warehouse_quantity: outside,
  };
  return {
    order_id: "11111111-1111-4111-8111-111111111111",
    order_code: "DH-1",
    order_status: "CONFIRMED",
    fulfillment_outcome: "OPEN",
    closed_short_at: null,
    items: [{
      order_item_id: "order-item-1",
      product_id: "product-1",
      product_code: "SP-A",
      product_name: "Sản phẩm A",
      ordered_quantity: 3,
      delivered_quantity: 2,
      missing_quantity: 1,
      supplemental_in_process_quantity: supplementStatus === "HELD" ? 1 : 0,
      supplemental_available_quantity: supplementStatus === "HELD" ? 0 : 1,
    }],
    lots: [
      {
        allocation_id: "root-allocation",
        origin_allocation_id: null,
        warehouse_id: "warehouse-1",
        warehouse_code: "KHO-A",
        status: "ISSUED",
        lines: [rootLine],
      },
      ...(supplementStatus === "HELD" ? [{
        allocation_id: "supplement-allocation",
        origin_allocation_id: "root-allocation",
        warehouse_id: "warehouse-1",
        warehouse_code: "KHO-A",
        status: "HELD",
        lines: [{ ...rootLine, allocation_item_id: "supplement-line", allocated_quantity: 1, delivered_quantity: 0, returned_eligible_quantity: 0, warehouse_held_quantity: 1 }],
      }] : []),
    ],
  };
}

test("QD-03 coordinator cancels only a held supplement with a reason", async () => {
  const requests: Array<{ url: string; body?: unknown }> = [];
  const open = reconciliationOrder({ supplementStatus: "HELD" });
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    requests.push({ url, ...(init?.body ? { body: JSON.parse(String(init.body)) } : {}) });
    return json(open);
  };
  render(<ReconciliationPage role="COORDINATOR" />);
  fireEvent.change(screen.getByLabelText("Mã đơn hàng hoặc ID"), { target: { value: open.order_id } });
  fireEvent.click(screen.getByRole("button", { name: "Tải đối soát" }));
  await screen.findByText("DH-1");
  fireEvent.change(screen.getByLabelText("Lý do hủy lô supplement-allocation"), { target: { value: "Khách không nhận bù" } });
  fireEvent.click(screen.getByRole("button", { name: "Hủy lần giao bù" }));
  await screen.findByText("Đã hủy lô giao bổ sung và nhả hàng đã giữ.");
  assert.equal(requests.at(-1)?.url.endsWith("/orders/11111111-1111-4111-8111-111111111111/supplements/supplement-allocation/cancel"), true);
  assert.deepEqual(requests.at(-1)?.body, { reason: "Khách không nhận bù" });
});

test("QD-04 and QD-05 wait for returns or declare the exact loss with evidence", async () => {
  const requests: Array<{ url: string; body?: unknown }> = [];
  const open = reconciliationOrder({ outside: 1 });
  const closed = { ...open, fulfillment_outcome: "CLOSED_SHORT", closed_short_at: "2026-12-13T00:00:00.000Z" };
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    requests.push({ url, ...(init?.body ? { body: JSON.parse(String(init.body)) } : {}) });
    return json(init?.method === "POST" ? closed : open);
  };
  render(<ReconciliationPage role="COORDINATOR" />);
  fireEvent.change(screen.getByLabelText("Mã đơn hàng hoặc ID"), { target: { value: open.order_id } });
  fireEvent.click(screen.getByRole("button", { name: "Tải đối soát" }));
  await screen.findByText("DH-1");
  assert.equal(screen.getByRole<HTMLButtonElement>("button", { name: "Giữ hàng giao bổ sung" }).disabled, true);
  assert.ok(screen.getByText(/Chưa thể giao bù vì còn hàng chưa về kho/));

  fireEvent.change(screen.getByLabelText("Số lượng mất SP-A"), { target: { value: "1" } });
  fireEvent.change(screen.getByLabelText("Lý do mất SP-A"), { target: { value: "Đơn vị vận chuyển làm mất" } });
  fireEvent.change(screen.getByLabelText("Chứng cứ mất SP-A"), { target: { value: "BB-001" } });
  fireEvent.change(screen.getByLabelText("Lý do kết thúc đơn"), { target: { value: "Khách dừng nhận" } });
  fireEvent.click(screen.getByRole("button", { name: "Đóng đơn giao thiếu" }));
  await screen.findByText("Đã đóng đơn giao thiếu sau khi đối soát hoàn tất.");
  assert.deepEqual(requests.at(-1)?.body, {
    reason: "Khách dừng nhận",
    losses: [{
      allocation_item_id: "root-line",
      quantity: 1,
      reason: "Đơn vị vận chuyển làm mất",
      evidence: "BB-001",
    }],
  });
});

test("TC-055 retries the same partial receipt after a lost response, then starts a new receipt", async () => {
  const keys: string[] = [];
  const receipts = new Set<string>();
  globalThis.fetch = async (_input, init) => {
    if (init?.method !== "POST") return json({ items: [{
      delivery_attempt_id: "attempt-a", allocation_id: "lot-a", order_code: "DH-A", warehouse_code: "A",
      lines: [{ allocation_item_id: "a", product_code: "AO", product_name: "Áo", outstanding_quantity: 3 - receipts.size }],
    }] });
    const key = new Headers(init.headers).get("Idempotency-Key")!;
    keys.push(key);
    receipts.add(key);
    if (keys.length === 1) throw new Error("Response lost after commit");
    return json({ return_receipt_id: key }, 201);
  };
  render(<ReconciliationPage role="WAREHOUSE_STAFF" />);
  const input = () => screen.getByLabelText<HTMLInputElement>("Hàng tốt AO");
  const submit = () => fireEvent.click(screen.getByRole("button", { name: "Xác nhận thực nhận" }));
  await screen.findByText("DH-A");
  fireEvent.change(input(), { target: { value: "1" } });
  submit();
  await screen.findByText(/Chưa rõ phiếu/);
  assert.ok(input().disabled);
  submit();
  await screen.findByText("2");
  assert.equal(input().value, "0");
  assert.ok(keys[0]);
  assert.equal(keys[1], keys[0]);
  fireEvent.change(input(), { target: { value: "1" } });
  submit();
  await screen.findByText("1");
  assert.notEqual(keys[2], keys[1]);
  assert.equal(receipts.size, 2);
});

test("QD-05 identifies each shipment and reports damaged returns by receipt", async () => {
  const order = reconciliationOrder({ outside: 1 });
  const lot = order.lots[0];
  const lots = ["VD-01", "VD-02"].map((tracking_code) => ({
    ...lot, allocation_id: tracking_code, shipment: { tracking_code },
    lines: [{ ...lot.lines[0], allocation_item_id: tracking_code, returned_total_quantity: 3,
      returned_eligible_quantity: 2, returned_damaged_quantity: 1,
      return_receipts: [{ return_receipt_id: tracking_code, confirmed_at: "2026-12-13T01:00:00Z",
        eligible_quantity: 2, damaged_quantity: 1, damage_reason: "Rách áo" }] }],
  }));
  globalThis.fetch = async () => json({ ...order, lots });
  render(<ReconciliationPage role="COORDINATOR" />);
  fireEvent.change(screen.getByLabelText("Mã đơn hàng hoặc ID"), { target: { value: order.order_id } });
  fireEvent.click(screen.getByRole("button", { name: "Tải đối soát" }));
  await screen.findByText("DH-1");
  assert.equal(screen.getAllByText(/Rách áo/).length, 2);
  for (const lot of lots) {
    const legend = screen.getByText(new RegExp(lot.allocation_id + " · còn ngoài kho"));
    assert.equal(legend.tagName, "LEGEND");
  }
});
