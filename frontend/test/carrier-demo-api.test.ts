import assert from "node:assert/strict";
import test from "node:test";
import { carrierDemoApi } from "../src/features/transport/carrier-demo-api";
import { controlApi } from "../src/features/control/control-api";
import { ordersApi } from "../src/features/orders/orders-api";

globalThis.location = { protocol: "http:" } as Location;
globalThis.document = { cookie: "" } as Document;
globalThis.window = new EventTarget() as Window & typeof globalThis;
Object.defineProperty(globalThis, "crypto", { value: { randomUUID: () => "11111111-1111-4111-8111-111111111111" }, configurable: true });

test("carrier demo gửi đúng hợp đồng tạo, bàn giao, kết quả và tín hiệu hoàn", async () => {
  const writes: Array<{ path: string; body: unknown; key: string | null }> = [];
  globalThis.fetch = async (input, init) => {
    writes.push({ path: String(input), body: JSON.parse(String(init?.body)), key: new Headers(init?.headers).get("Idempotency-Key") });
    if (String(input).endsWith("/simulator/result")) return new Response(JSON.stringify({ shipment: { id: "s1" }, attempt: {} }), { status: 201 });
    return new Response(JSON.stringify({ id: "s1", status: "DRAFT" }), { status: String(input).endsWith("/shipments") ? 201 : 200 });
  };
  await carrierDemoApi.createShipment({ allocation_id: "a1", carrier_id: "c1", handover_due_at: "2026-12-03T02:00:00.000Z", delivery_note: null });
  await carrierDemoApi.handover("s1", { expected_version: 1, lines: [{ allocation_item_id: "ai1", actual_quantity: 4 }], evidence: "Đếm đủ" });
  await carrierDemoApi.recordResult("s1", 2, "PARTIAL");
  await carrierDemoApi.expectReturn("s1", 3);
  assert.deepEqual(writes.map((item) => item.path), ["/api/carrier-demo/shipments", "/api/carrier-demo/shipments/s1/handover", "/api/carrier-demo/shipments/s1/simulator/result", "/api/carrier-demo/shipments/s1/simulator/return-expected"]);
  assert.equal(writes[0].key, "11111111-1111-4111-8111-111111111111");
  assert.equal(writes[1].key, null);
  assert.deepEqual(writes[2].body, { expected_version: 2, scenario: "PARTIAL" });
  assert.equal(writes[3].key, "11111111-1111-4111-8111-111111111111");
});

test("deadline, thực nhận hai loại, giao lại và đóng thiếu dùng owner command", async () => {
  const writes: Array<{ path: string; body: unknown }> = [];
  globalThis.fetch = async (input, init) => {
    writes.push({ path: String(input), body: JSON.parse(String(init?.body)) });
    return new Response(JSON.stringify({ id: "ok", items: [] }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  await ordersApi.updateDeliveryDeadline("o1", { expected_version: 4, expected_delivery_at: "2026-12-04T02:00:00.000Z", reason: "Khách đổi lịch" });
  await controlApi.confirmCarrierReturn("key-12345678", { delivery_attempt_id: "d1", lines: [{ allocation_item_id: "ai1", eligible_quantity: 3, not_eligible_quantity: 1, condition_reason: "Rách hộp" }] });
  await controlApi.createCarrierRetry({ root_allocation_id: "a1", lines: [{ order_item_id: "oi1", quantity: 3 }], reason: "Giao lại" });
  await controlApi.cancelCarrierRetry("retry1", "Hủy trước xuất");
  await controlApi.closeShort("o1", { expected_version: 5, reason: "Hết lượt", evidence: "Đã đối soát" });
  assert.deepEqual(writes.map((item) => item.path), ["/api/orders/o1/delivery-deadline", "/api/control/returns", "/api/control/carrier-retries", "/api/control/carrier-retries/retry1/cancel", "/api/control/orders/o1/close-short"]);
  assert.deepEqual(writes[1].body, { delivery_attempt_id: "d1", lines: [{ allocation_item_id: "ai1", eligible_quantity: 3, not_eligible_quantity: 1, condition_reason: "Rách hộp" }] });
});
