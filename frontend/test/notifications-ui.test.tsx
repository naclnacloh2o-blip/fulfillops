import { JSDOM } from "jsdom";
import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import React from "react";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost:5173/notifications",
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
const { NotificationsPage } =
  await import("../src/features/control/NotificationsPage");

afterEach(() => cleanup());

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

test("notification center reuses the alert feed and filters by alert status", async () => {
  const requests: string[] = [];
  globalThis.fetch = async (input) => {
    const url = String(input);
    requests.push(url);
    const status = new URL(url, "http://localhost").searchParams.get("status");
    const items = status === "OPEN" ? [{
      id: "alert-1",
      rule_code: "TASK_BLOCKED",
      entity_type: "WAREHOUSE_TASK",
      entity_id: "task-1",
      severity: "HIGH",
      status: "OPEN",
      evidence: { reason: "Thiếu hàng" },
      first_detected_at: "2026-12-01T10:00:00.000Z",
      last_detected_at: "2026-12-01T10:00:00.000Z",
      acknowledged_by: null,
      acknowledged_at: null,
      resolved_by: null,
      resolved_at: null,
      resolution_reason: null,
      previous_occurrence_id: null,
      version: 1,
    }] : [];
    return json({
      items,
      page: 1,
      page_size: 20,
      total: items.length,
    });
  };

  render(<NotificationsPage />);
  assert.ok(await screen.findByText("Nhiệm vụ kho bị chặn"));
  assert.ok(screen.getByText("1 cảnh báo"));
  assert.ok(screen.getByText(/Thiếu hàng/));

  fireEvent.change(screen.getByLabelText("Lọc trạng thái cảnh báo"), {
    target: { value: "RESOLVED" },
  });
  await waitFor(() => assert.ok(screen.getByText("Không có cảnh báo phù hợp.")));
  assert.ok(requests.some((url) => url.includes("status=RESOLVED")));
  assert.equal(screen.queryByText("Đánh dấu đã đọc"), null);
});
