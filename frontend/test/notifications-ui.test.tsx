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

test("notification center loads alerts, tracks per-user read state, and opens control", async () => {
  const readIds = new Set<string>();
  const allIds = ["notification-1", "notification-2"];
  const navigation: string[] = [];

  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url.startsWith("/api/control/notifications?")) {
      const items = allIds.map((id, index) => ({
        id,
        created_at: "2026-12-01T10:00:00.000Z",
        read_at: readIds.has(id) ? "2026-12-01T11:00:00.000Z" : null,
        alert: {
          id: `alert-${index + 1}`,
          rule_code: index === 0 ? "TASK_BLOCKED" : "TASK_OVERDUE",
          entity_type: "WAREHOUSE_TASK",
          entity_id: `task-${index + 1}`,
          severity: "HIGH",
          status: "OPEN",
          first_detected_at: "2026-12-01T10:00:00.000Z",
        },
      }));
      return json({
        items,
        page: 1,
        page_size: 20,
        total: items.length,
        unread_count: items.filter((item) => item.read_at === null).length,
      });
    }
    if (url.endsWith("/read-all") && init?.method === "POST") {
      allIds.forEach((id) => readIds.add(id));
      return json({ updated_count: allIds.length });
    }
    if (url.endsWith("/read") && init?.method === "PATCH") {
      const parts = url.split("/");
      readIds.add(parts[parts.length - 2]);
      return json({});
    }
    throw new Error(`Unexpected fetch ${url} ${init?.method ?? "GET"}`);
  };

  render(<NotificationsPage navigate={(path) => navigation.push(path)} />);
  assert.ok(await screen.findByText("Nhiệm vụ kho bị chặn"));
  assert.ok(screen.getByText("Chưa đọc: 2"));

  fireEvent.click(screen.getAllByRole("button", { name: "Đánh dấu đã đọc" })[0]);
  await waitFor(() => assert.ok(screen.getByText("Chưa đọc: 1")));

  fireEvent.click(screen.getByRole("button", { name: "Đánh dấu tất cả đã đọc" }));
  await waitFor(() => assert.ok(screen.getByText("Chưa đọc: 0")));

  fireEvent.click(screen.getAllByRole("button", { name: "Xem cảnh báo" })[0]);
  await waitFor(() => assert.deepEqual(navigation, ["/control"]));
});
