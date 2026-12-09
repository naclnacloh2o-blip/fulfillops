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

const allocation = {
  id: "00000000-0000-4000-8000-000000000001",
  allocation_id: "00000000-0000-4000-8000-000000000001",
  order_id: "00000000-0000-4000-8000-000000000010",
  order_code: "DH-033",
  order_expected_delivery_at: null,
  warehouse_id: "00000000-0000-4000-8000-000000000020",
  warehouse_code: "HN",
  issued_at: "2026-12-09T09:00:00.000Z",
  lines: [
    {
      allocation_item_id: "00000000-0000-4000-8000-000000000030",
      order_item_id: "00000000-0000-4000-8000-000000000040",
      product_code: "SKU-01",
      product_name: "Nước suối",
      unit: "chai",
      quantity: 5,
    },
  ],
};

const carrier = {
  id: "00000000-0000-4000-8000-000000000050",
  code: "GHN_DEMO",
  name: "Giao Hàng Nhanh Demo",
  active: true,
  daily_lot_limit: 2,
  committed_count: 0,
  remaining_capacity: 2,
  eligible: true,
  exclusion_reasons: [],
  business_date: "2026-12-09",
};

function makeShipment(status: "DRAFT" | "HANDED_OVER" = "DRAFT", version = 1) {
  return {
    id: "00000000-0000-4000-8000-000000000060",
    tracking_code: "DEMO-20261209-ABCDEF123456",
    allocation_id: allocation.id,
    order_id: allocation.order_id,
    order_code: "DH-033",
    warehouse_id: allocation.warehouse_id,
    warehouse_code: "HN",
    carrier_id: carrier.id,
    carrier_code: carrier.code,
    carrier_name: carrier.name,
    status,
    delivery_note: "Giao cổng A",
    version,
    created_at: "2026-12-09T09:30:00.000Z",
    handover_due_at: "2026-12-09T14:00:00.000Z",
    handover_overdue: false,
    evaluation_instant: "2026-12-09T10:00:00.000Z",
    order_expected_delivery_at: null,
    handed_over_at: status === "HANDED_OVER" ? "2026-12-09T10:05:00.000Z" : null,
    demo: true as const,
    lines: allocation.lines,
    audit: [
      {
        action: "CARRIER_SHIPMENT_CREATED",
        actor_id: "u1",
        reason: null,
        created_at: "2026-12-09T09:30:00.000Z",
      },
    ],
  };
}

test("TV8 coordinator creates DRAFT shipment, records discrepancy, and confirms full-lot handover", async () => {
  let currentShipment: ReturnType<typeof makeShipment> | null = null;
  let createIdempotencyHeader: string | null = null;
  let rejectedPayload: Record<string, unknown> | null = null;
  let handoverPayload: Record<string, unknown> | null = null;

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";

    if (url.startsWith("/api/transport/resources")) {
      return json({
        warehouses: [{ id: allocation.warehouse_id, warehouse_code: "HN", name: "Kho HN" }],
        vehicles: [],
        drivers: [],
        eligible_allocations: [],
      });
    }
    if (url.startsWith("/api/transport/trips")) {
      return json({ items: [], total: 0 });
    }
    if (url.startsWith("/api/carrier-demo/eligible-allocations")) {
      return json({
        items: currentShipment ? [] : [allocation],
        page: 1,
        page_size: 100,
        total: currentShipment ? 0 : 1,
      });
    }
    if (url.startsWith("/api/carrier-demo/carriers/eligible")) {
      return json({
        items: [carrier],
        page: 1,
        page_size: 100,
        total: 1,
        eligible_total: 1,
        ineligible_total: 0,
        business_date: "2026-12-09",
      });
    }
    if (url.startsWith("/api/carrier-demo/shipments?") && method === "GET") {
      return json({
        items: currentShipment ? [currentShipment] : [],
        page: 1,
        page_size: 100,
        total: currentShipment ? 1 : 0,
      });
    }
    if (url === "/api/carrier-demo/shipments" && method === "POST") {
      const headers = new Headers(init?.headers);
      createIdempotencyHeader = headers.get("Idempotency-Key");
      currentShipment = makeShipment("DRAFT", 1);
      return json(currentShipment, 201);
    }
    if (url.endsWith("/handover-rejections") && method === "POST") {
      rejectedPayload = JSON.parse(String(init?.body ?? "{}")) as Record<
        string,
        unknown
      >;
      return json(currentShipment, 200);
    }
    if (url.endsWith("/handover") && method === "POST") {
      handoverPayload = JSON.parse(String(init?.body ?? "{}")) as Record<
        string,
        unknown
      >;
      currentShipment = makeShipment("HANDED_OVER", 2);
      return json(currentShipment, 200);
    }
    if (url.startsWith("/api/carrier-demo/shipments/") && method === "GET") {
      return json(currentShipment);
    }
    throw new Error(`Unexpected fetch: ${method} ${url}`);
  }) as typeof fetch;

  render(<TransportPage role="COORDINATOR" />);

  await waitFor(() =>
    screen.getByRole("tab", { name: "Vận đơn & bàn giao (Carrier)" }),
  );
  fireEvent.click(
    screen.getByRole("tab", { name: "Vận đơn & bàn giao (Carrier)" }),
  );

  await waitFor(() => screen.getByLabelText("Lô đã xuất kho"));
  await waitFor(() => {
    const select = screen.getByLabelText("Đối tác vận chuyển") as HTMLSelectElement;
    assert.ok(select.value === carrier.id);
  });

  fireEvent.click(screen.getByRole("button", { name: "Tạo vận đơn nháp" }));
  await waitFor(() =>
    screen.getByText(/Đã tạo vận đơn nháp DEMO-20261209-ABCDEF123456/),
  );
  assert.ok(createIdempotencyHeader && createIdempotencyHeader.length >= 8);

  // Record discrepancy keeping DRAFT
  fireEvent.change(screen.getByLabelText("Số lượng thực nhận SKU-01"), {
    target: { value: "4" },
  });
  fireEvent.change(screen.getByLabelText("Lý do sai lệch"), {
    target: { value: "Thiếu 1 chai" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Ghi nhận sai lệch / từ chối" }),
  );
  await waitFor(() =>
    screen.getByText(/lô vẫn ở trạng thái Nháp tại kho xuất/),
  );
  assert.equal(rejectedPayload?.reason, "Thiếu 1 chai");

  // Confirm full-lot handover
  fireEvent.change(screen.getByLabelText("Số lượng thực nhận SKU-01"), {
    target: { value: "5" },
  });
  fireEvent.change(screen.getByLabelText("Chứng cứ bàn giao"), {
    target: { value: "Biên bản #BB-01" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Xác nhận bàn giao nguyên lô" }),
  );
  await waitFor(() =>
    screen.getByText(/Đã xác nhận bàn giao nguyên lô DEMO-20261209-ABCDEF123456/),
  );
  assert.equal(handoverPayload?.evidence, "Biên bản #BB-01");
});
