import { JSDOM } from "jsdom";
import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import React from "react";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost:5173/control",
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
const { ControlPage } = await import("../src/features/control/ControlPage");

afterEach(() => cleanup());
function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const alert = {
  id: "alert-1",
  rule_code: "TASK_BLOCKED",
  entity_type: "WAREHOUSE_TASK",
  entity_id: "task-1",
  severity: "HIGH",
  status: "OPEN",
  evidence: { status: "BLOCKED", version: 2, order_id: "order-1" },
  first_detected_at: "2026-12-01T01:00:00.000Z",
  last_detected_at: "2026-12-01T01:00:00.000Z",
  acknowledged_by: null,
  acknowledged_at: null,
  resolved_by: null,
  resolved_at: null,
  resolution_reason: null,
  previous_occurrence_id: null,
  version: 1,
};
const recommendation = {
  id: "recommendation-1",
  alert_id: "alert-1",
  type: "ALLOCATION_REPLACEMENT",
  target_id: "order-1",
  status: "READY",
  input_versions: [{ entity_type: "ORDER", entity_id: "order-1", version: 2 }],
  generated_at: "2026-12-01T02:00:00.000Z",
  no_feasible_reasons: [],
  candidates: [
    {
      id: "candidate-1",
      rank: 1,
      feasible: true,
      hard_constraints: [
        { code: "FULL_COVERAGE", passed: true, detail: "Đủ toàn bộ dòng" },
      ],
      rank_components: {
        warehouse_count: 1,
        changed_allocation_line_count: 1,
        minimum_availability_slack_bps: 5000,
        open_task_count_at_candidate_warehouses: 0,
      },
      canonical_signature: "warehouse-1:item-1:5",
      proposed_changes: {
        type: "ALLOCATION_REPLACEMENT",
        order_id: "order-1",
        source_allocation_ids: ["allocation-1"],
        lines: [
          { order_item_id: "item-1", warehouse_id: "warehouse-1", quantity: 5 },
        ],
      },
    },
  ],
  decided_by: null,
  decided_at: null,
  decision_reason: null,
  version: 1,
};

test("TC-084 TC-086 coordinator xử lý alert, sinh và phê duyệt đề xuất có xếp hạng", async () => {
  const writes: { url: string; body: unknown }[] = [];
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (
      url.startsWith("/api/control/alerts?") &&
      (!init?.method || init.method === "GET")
    )
      return json({ items: [alert], page: 1, page_size: 20, total: 1 });
    if (url === "/api/control/recommendations?page=1&page_size=50")
      return json({ items: [], page: 1, page_size: 50, total: 0 });
    if (url.startsWith("/api/control/dashboard?"))
      return json({
        from: "2026-11-24T00:00:00.000Z",
        to: "2026-12-01T00:00:00.000Z",
        timezone: "UTC",
        generated_at: "2026-12-01T00:01:00.000Z",
        metrics: [
          {
            code: "confirmed_order_count",
            numerator: "4",
            denominator: "1",
            value: "4",
            unit: "count",
            drill_down_url:
              "/api/control/dashboard/confirmed_order_count/records",
          },
        ],
      });
    if (url === "/api/control/alerts/evaluate") {
      writes.push({ url, body: JSON.parse(String(init?.body)) });
      return json({
        evaluated_at: "2026-12-01T02:00:00.000Z",
        opened_count: 0,
        refreshed_count: 1,
        auto_resolved_count: 0,
      });
    }
    if (url === "/api/control/alerts/alert-1") {
      writes.push({ url, body: JSON.parse(String(init?.body)) });
      return json({
        ...alert,
        status: "ACKNOWLEDGED",
        version: 2,
        acknowledged_by: "coordinator-1",
        acknowledged_at: "2026-12-01T02:01:00.000Z",
      });
    }
    if (url === "/api/control/recommendations" && init?.method === "POST") {
      writes.push({ url, body: JSON.parse(String(init.body)) });
      return json(recommendation, 201);
    }
    if (url === "/api/control/recommendations/recommendation-1/approve") {
      writes.push({ url, body: JSON.parse(String(init?.body)) });
      return json({
        recommendation: { ...recommendation, status: "APPROVED", version: 2 },
        result: { items: [] },
      });
    }
    throw new Error(`Unexpected fetch ${url} ${init?.method ?? "GET"}`);
  };

  render(<ControlPage role="COORDINATOR" />);
  assert.ok((await screen.findAllByText(/nhiệm vụ kho bị chặn/i)).length >= 1);
  fireEvent.click(screen.getByRole("button", { name: /đánh giá cảnh báo/i }));
  await waitFor(() => assert.equal(writes.length, 1));
  fireEvent.change(screen.getByLabelText("Lý do cảnh báo alert-1"), {
    target: { value: "Đã tiếp nhận xử lý" },
  });
  fireEvent.click(screen.getByRole("button", { name: /nhận xử lý/i }));
  await waitFor(() => assert.equal(writes.length, 2));
  assert.deepEqual(writes[1].body, {
    expected_version: 1,
    action: "ACKNOWLEDGE",
    reason: "Đã tiếp nhận xử lý",
  });

  fireEvent.click(
    screen.getByRole("button", { name: "Dùng cảnh báo để đề xuất alert-1" }),
  );
  assert.equal(
    (screen.getByLabelText("ID mục tiêu đề xuất") as HTMLInputElement).value,
    "order-1",
  );
  assert.equal(
    (screen.getByLabelText("ID cảnh báo cho đề xuất") as HTMLInputElement)
      .value,
    "alert-1",
  );
  fireEvent.click(screen.getByRole("button", { name: /sinh đề xuất/i }));
  assert.ok(await screen.findByText(/hạng 1/i));
  fireEvent.change(screen.getByLabelText("Lý do quyết định đề xuất"), {
    target: { value: "Phương án ít thay đổi nhất" },
  });
  fireEvent.click(screen.getByRole("button", { name: /phê duyệt phương án/i }));
  await waitFor(() => assert.equal(writes.length, 4));
  assert.deepEqual(writes[3].body, {
    expected_version: 1,
    candidate_id: "candidate-1",
    reason: "Phương án ít thay đổi nhất",
  });
  assert.ok(await screen.findByText(/đã phê duyệt phương án/i));
});

test("TC-089 điều phối lại chuyến sang chuyến nhận không gửi lịch thay thế", async () => {
  let payload: Record<string, unknown> | undefined;
  const tripRecommendation = {
    ...recommendation,
    id: "recommendation-trip-1",
    alert_id: null,
    type: "TRIP_REASSIGNMENT",
    target_id: "trip-source-1",
    input_versions: [
      { entity_type: "TRIP", entity_id: "trip-source-1", version: 2 },
      { entity_type: "TRIP", entity_id: "trip-destination-1", version: 3 },
    ],
    candidates: [
      {
        ...recommendation.candidates[0],
        id: "candidate-trip-1",
        hard_constraints: [
          {
            code: "SAME_WAREHOUSE_AND_CAPACITY",
            passed: true,
            detail: "Cùng kho và đủ tải trọng",
          },
        ],
        rank_components: {
          vehicle_capacity_slack_grams: "250000",
          driver_active_trip_count_in_window: 0,
        },
        canonical_signature:
          "transfer:trip-source-1:trip-destination-1:allocation-1",
        proposed_changes: {
          type: "TRIP_REASSIGNMENT",
          trip_id: "trip-source-1",
          destination_trip_id: "trip-destination-1",
          driver_user_id: "driver-1",
          vehicle_id: "vehicle-1",
          scheduled_start_at: "2026-12-02T01:00:00.000Z",
          scheduled_end_at: "2026-12-02T03:00:00.000Z",
          allocation_ids: ["allocation-1"],
        },
      },
    ],
  };
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url.startsWith("/api/control/alerts?"))
      return json({ items: [], page: 1, page_size: 20, total: 0 });
    if (url === "/api/control/recommendations?page=1&page_size=50")
      return json({ items: [], page: 1, page_size: 50, total: 0 });
    if (url.startsWith("/api/control/dashboard?"))
      return json({
        from: "2026-11-24T00:00:00.000Z",
        to: "2026-12-01T00:00:00.000Z",
        timezone: "UTC",
        generated_at: "2026-12-01T00:01:00.000Z",
        metrics: [],
      });
    if (url === "/api/control/recommendations" && init?.method === "POST") {
      payload = JSON.parse(String(init.body)) as Record<string, unknown>;
      return json(tripRecommendation, 201);
    }
    throw new Error(`Unexpected fetch ${url} ${init?.method ?? "GET"}`);
  };

  render(<ControlPage role="COORDINATOR" />);
  await screen.findByText(/không có cảnh báo phù hợp/i);
  fireEvent.change(screen.getByLabelText("Loại đề xuất"), {
    target: { value: "TRIP_REASSIGNMENT" },
  });
  fireEvent.change(screen.getByLabelText("ID mục tiêu đề xuất"), {
    target: { value: "trip-source-1" },
  });
  assert.ok(screen.getByLabelText("Lịch đề xuất bắt đầu"));
  assert.ok(screen.getByLabelText("Lịch đề xuất kết thúc"));
  fireEvent.change(screen.getByLabelText("ID chuyến nhận đề xuất"), {
    target: { value: "trip-destination-1" },
  });
  assert.equal(screen.queryByLabelText("Lịch đề xuất bắt đầu"), null);
  assert.equal(screen.queryByLabelText("Lịch đề xuất kết thúc"), null);
  fireEvent.click(screen.getByRole("button", { name: /sinh đề xuất/i }));

  await waitFor(() => assert.ok(payload));
  assert.deepEqual(payload, {
    type: "TRIP_REASSIGNMENT",
    target_id: "trip-source-1",
    destination_trip_id: "trip-destination-1",
  });
  assert.ok(await screen.findByText("trip-destination-1"));
  assert.ok(screen.getByText(/cùng kho và đủ tải trọng/i));
});

test("TC-097 dashboard dùng UTC và drill-down đúng source IDs", async () => {
  let recordsUrl = "";
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.startsWith("/api/control/alerts?"))
      return json({ items: [], page: 1, page_size: 20, total: 0 });
    if (url === "/api/control/recommendations?page=1&page_size=50")
      return json({ items: [], page: 1, page_size: 50, total: 0 });
    if (
      url.startsWith("/api/control/dashboard/confirmed_order_count/records?")
    ) {
      recordsUrl = url;
      return json({
        code: "confirmed_order_count",
        from: "2026-11-24T00:00:00.000Z",
        to: "2026-12-01T00:00:00.000Z",
        numerator_ids: ["order-1", "order-2"],
        denominator_ids: ["window"],
      });
    }
    if (url.startsWith("/api/control/dashboard?"))
      return json({
        from: "2026-11-24T00:00:00.000Z",
        to: "2026-12-01T00:00:00.000Z",
        timezone: "UTC",
        generated_at: "2026-12-01T00:01:00.000Z",
        metrics: [
          {
            code: "confirmed_order_count",
            numerator: "2",
            denominator: "1",
            value: "2",
            unit: "count",
            drill_down_url:
              "/api/control/dashboard/confirmed_order_count/records",
          },
        ],
      });
    throw new Error(`Unexpected fetch ${url}`);
  };
  render(<ControlPage role="COORDINATOR" />);
  fireEvent.click(
    await screen.findByRole("button", { name: /đối soát nguồn/i }),
  );
  assert.ok(await screen.findByText(/order-1, order-2/i));
  assert.match(recordsUrl, /from=.*Z/);
  assert.match(recordsUrl, /to=.*Z/);
});

test("TC-094 warehouse staff xác nhận hàng trả với idempotency key", async () => {
  let payload: unknown;
  const keys: string[] = [];
  let available = true;
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url === "/api/control/returns/eligible")
      return json({
        items: available
          ? [
              {
                allocation_id: "allocation-1",
                order_code: "DH-001",
                warehouse_id: "warehouse-1",
                warehouse_code: "HN",
                trip_code: "TRIP-001",
                lines: [
                  {
                    allocation_item_id: "allocation-item-1",
                    product_code: "nuoc-001",
                    product_name: "Nước lọc",
                    issued_quantity: 5,
                    delivered_quantity: 2,
                    returned_quantity: 0,
                    returnable_quantity: 3,
                  },
                ],
              },
            ]
          : [],
      });
    if (url === "/api/control/returns") {
      payload = JSON.parse(String(init?.body));
      keys.push(new Headers(init?.headers).get("Idempotency-Key") ?? "");
      if (keys.length === 1) throw new TypeError("Mất response sau khi gửi");
      available = false;
      return json(
        {
          id: "receipt-1",
          allocation_id: "allocation-1",
          warehouse_id: "warehouse-1",
          status: "CONFIRMED",
          lines: [
            {
              id: "receipt-line-1",
              allocation_item_id: "allocation-item-1",
              quantity: 3,
              product_code: "nuoc-001",
            },
          ],
          reason: "Đã kiểm đếm",
          confirmed_by: "staff-1",
          confirmed_at: "2026-12-01T03:00:00.000Z",
          version: 1,
        },
        201,
      );
    }
    throw new Error(`Unexpected fetch ${url}`);
  };

  render(<ControlPage role="WAREHOUSE_STAFF" />);
  fireEvent.change(await screen.findByLabelText("Số lượng trả nuoc-001"), {
    target: { value: "3" },
  });
  fireEvent.change(screen.getByLabelText("Lý do nhận trả DH-001"), {
    target: { value: "Đã kiểm đếm" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: /xác nhận hàng trả DH-001/i }),
  );
  assert.ok(await screen.findByText(/không thể kết nối/i));
  fireEvent.click(
    screen.getByRole("button", { name: /xác nhận hàng trả DH-001/i }),
  );
  await waitFor(() => assert.equal(keys.length, 2));
  assert.ok(keys[0]);
  assert.equal(keys[0], keys[1]);
  assert.deepEqual(payload, {
    allocation_id: "allocation-1",
    lines: [{ allocation_item_id: "allocation-item-1", quantity: 3 }],
    reason: "Đã kiểm đếm",
  });
  assert.ok(await screen.findByText(/receipt-1/i));
});
