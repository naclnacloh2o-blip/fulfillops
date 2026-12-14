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
const { CarrierHandoverPanel } =
  await import("../src/features/transport/CarrierHandoverPanel");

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
  issued_at: null,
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
  daily_lot_limit: null,
  committed_count: 0,
  remaining_capacity: null,
  eligible: true,
  exclusion_reasons: [],
  business_date: "2026-12-09",
};

function makeShipment(status: "DRAFT" | "HANDED_OVER" = "DRAFT", version = 1) {
  return {
    id: "00000000-0000-4000-8000-000000000060",
    tracking_code: "DEMO-20261209-ABCDEF123456",
    delivery_address: "Địa chỉ giao đã cập nhật",
    recipient_phone: "0912345678",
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

test("TV8 coordinator creates DRAFT shipment, records carrier refusal, and confirms full-lot handover", async () => {
  let currentShipment: ReturnType<typeof makeShipment> | null = null;
  let createIdempotencyHeader: string | null = null;
  let rejectedPayload: Record<string, unknown> | null = null;
  let handoverPayload: Record<string, unknown> | null = null;

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";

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

  render(<CarrierHandoverPanel />);

  await screen.findByLabelText("Lô phân bổ");
  await waitFor(() => {
    const select = screen.getByLabelText("Đối tác vận chuyển") as HTMLSelectElement;
    assert.ok(select.value === carrier.id);
  });

  fireEvent.click(screen.getByRole("button", { name: "Tạo vận đơn nháp" }));
  await waitFor(() =>
    screen.getByText(/Đã tạo vận đơn nháp DEMO-20261209-ABCDEF123456/),
  );
  assert.ok(createIdempotencyHeader && createIdempotencyHeader.length >= 8);
  await screen.findByText(/Địa chỉ giao đã cập nhật.*0912345678/);

  // The carrier declines a complete lot and the draft can be handed over later.
  fireEvent.change(screen.getByLabelText("Số lượng thực nhận SKU-01"), {
    target: { value: "5" },
  });
  fireEvent.change(screen.getByLabelText("Lý do sai lệch"), {
    target: { value: "Đối tác từ chối nhận đủ kiện" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Ghi nhận sai lệch / từ chối" }),
  );
  await waitFor(() =>
    screen.getByText(/Đã ghi nhận từ chối bàn giao/),
  );
  assert.equal(rejectedPayload?.reason, "Đối tác từ chối nhận đủ kiện");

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

test("coordinator identifies similar lots and searches or pages beyond the first 100", async () => {
  const requestedAllocationUrls: string[] = [];
  const secondAllocation = {
    ...allocation,
    id: "00000000-0000-4000-8000-000000000002",
    allocation_id: "00000000-0000-4000-8000-000000000002",
    lines: [{ ...allocation.lines[0], allocation_item_id: "line-2", quantity: 2 }],
  };

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.startsWith("/api/carrier-demo/eligible-allocations")) {
      requestedAllocationUrls.push(url);
      const params = new URLSearchParams(url.split("?")[1]);
      const page = Number(params.get("page"));
      const q = params.get("q");
      return json({
        items: q === "SKU-01" ? [secondAllocation] : page === 1 ? [allocation, secondAllocation] : [secondAllocation],
        page,
        page_size: 100,
        total: q === "SKU-01" ? 1 : 101,
      });
    }
    if (url.startsWith("/api/carrier-demo/carriers/eligible")) {
      return json({
        items: [carrier], page: 1, page_size: 100, total: 1,
        eligible_total: 1, ineligible_total: 0, business_date: "2026-12-09",
      });
    }
    if (url.startsWith("/api/carrier-demo/shipments?")) {
      return json({ items: [], page: 1, page_size: 100, total: 0 });
    }
    throw new Error(`Unexpected fetch: ${url}`);
  }) as typeof fetch;

  render(<CarrierHandoverPanel />);

  const lotSelect = await screen.findByLabelText("Lô phân bổ") as HTMLSelectElement;
  await waitFor(() => assert.equal(lotSelect.options.length, 3));
  assert.match(lotSelect.options[1].text, /Lô 00000001 · SKU-01 × 5/);
  assert.match(lotSelect.options[2].text, /Lô 00000002 · SKU-01 × 2/);

  fireEvent.click(screen.getByRole("button", { name: "Trang lô sau →" }));
  await waitFor(() => assert.ok(requestedAllocationUrls.some((url) => url.includes("page=2"))));

  fireEvent.change(screen.getByLabelText("Tìm lô phân bổ"), {
    target: { value: "SKU-01" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Tìm lô" }));
  await waitFor(() => assert.ok(requestedAllocationUrls.some((url) => url.includes("q=SKU-01"))));
  assert.match(screen.getByText(/Trang 1\/1 · 1 lô/).textContent ?? "", /1 lô/);
});
