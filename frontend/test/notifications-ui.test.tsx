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
const { render, screen, fireEvent, cleanup, waitFor, act } =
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

function controlledFeed() {
  const pending: { url: URL; resolve: (response: Response) => void }[] = [];
  globalThis.fetch = (input) => new Promise<Response>((resolve) => {
    pending.push({ url: new URL(String(input), "http://localhost"), resolve });
  });
  return pending;
}

function feed(status: string, page = 1, total = 1) {
  return json({
    items: [{
      id: `${status}-${page}`, rule_code: "TASK_BLOCKED", severity: "HIGH",
      status, entity_type: "WAREHOUSE_TASK", entity_id: `task-${status}-${page}`,
      evidence: {}, last_detected_at: "2026-12-01T10:00:00.000Z",
    }],
    page, page_size: 20, total,
  });
}

test("late OPEN response cannot replace RESOLVED items or total", async () => {
  const pending = controlledFeed();
  render(<NotificationsPage />);
  fireEvent.change(screen.getByLabelText("Lọc trạng thái cảnh báo"), {
    target: { value: "RESOLVED" },
  });
  assert.equal(pending[1].url.searchParams.get("status"), "RESOLVED");
  await act(async () => pending[1].resolve(feed("RESOLVED")));
  await act(async () => pending[0].resolve(feed("OPEN", 1, 3)));
  assert.equal((screen.getByLabelText("Lọc trạng thái cảnh báo") as HTMLSelectElement).value, "RESOLVED");
  assert.ok(screen.getByText(/task-RESOLVED-1/));
  assert.equal(screen.queryByText(/task-OPEN/), null);
  assert.ok(screen.getByText("1 cảnh báo"));
});

test("obsolete failure cannot end current loading or display an error", async () => {
  const pending = controlledFeed();
  render(<NotificationsPage />);
  fireEvent.change(screen.getByLabelText("Lọc trạng thái cảnh báo"), {
    target: { value: "RESOLVED" },
  });
  await act(async () => pending[0].resolve(json({ message: "Lỗi yêu cầu cũ" }, 500)));
  assert.ok(screen.getByText("Đang tải cảnh báo…"));
  assert.equal(screen.queryByRole("alert"), null);
  await act(async () => pending[1].resolve(feed("RESOLVED")));
  assert.ok(screen.getByText(/task-RESOLVED-1/));
});

test("current failure is shown but a later obsolete failure is ignored", async () => {
  const pending = controlledFeed();
  render(<NotificationsPage />);
  fireEvent.change(screen.getByLabelText("Lọc trạng thái cảnh báo"), {
    target: { value: "RESOLVED" },
  });
  await act(async () => pending[1].resolve(json({ message: "Lỗi hiện tại" }, 500)));
  assert.match(screen.getByRole("alert").textContent ?? "", /Lỗi hiện tại/);
  await act(async () => pending[0].resolve(json({ message: "Lỗi yêu cầu cũ" }, 500)));
  assert.match(screen.getByRole("alert").textContent ?? "", /Lỗi hiện tại/);
});

test("overlapping automatic refreshes keep the newest response", async () => {
  const originalInterval = window.setInterval;
  let refresh: () => void = () => { throw new Error("Missing refresh timer"); };
  window.setInterval = ((callback: () => void) => {
    refresh = callback;
    return 1;
  }) as typeof window.setInterval;
  try {
    const pending = controlledFeed();
    render(<NotificationsPage />);
    await act(async () => pending[0].resolve(feed("OPEN")));
    act(() => refresh());
    act(() => refresh());
    await act(async () => pending[2].resolve(feed("OPEN", 1, 2)));
    await act(async () => pending[1].resolve(feed("OPEN", 1, 3)));
    assert.ok(screen.getByText("2 cảnh báo"));
  } finally {
    cleanup();
    window.setInterval = originalInterval;
  }
});

test("old page refresh cannot reset the current page", async () => {
  const originalInterval = window.setInterval;
  let refresh: () => void = () => { throw new Error("Missing refresh timer"); };
  window.setInterval = ((callback: () => void) => {
    refresh = callback;
    return 1;
  }) as typeof window.setInterval;
  try {
    const pending = controlledFeed();
    render(<NotificationsPage />);
    await act(async () => pending[0].resolve(feed("OPEN", 1, 40)));
    act(() => refresh());
    fireEvent.click(screen.getByText("Trang sau"));
    assert.equal(pending[2].url.searchParams.get("page"), "2");
    await act(async () => pending[2].resolve(feed("OPEN", 2, 40)));
    await act(async () => pending[1].resolve(feed("OPEN", 1, 40)));
    assert.ok(screen.getByText("Trang 2 · 40 cảnh báo"));
    assert.ok(screen.getByText(/task-OPEN-2/));
  } finally {
    cleanup();
    window.setInterval = originalInterval;
  }
});

test("failed filter change hides the previous alert list and total", async () => {
  const pending = controlledFeed();
  render(<NotificationsPage />);
  await act(async () => pending[0].resolve(feed("OPEN", 1, 3)));
  assert.ok(screen.getByText(/task-OPEN-1/));
  assert.ok(screen.getByText("3 cảnh báo"));

  fireEvent.change(screen.getByLabelText("Lọc trạng thái cảnh báo"), {
    target: { value: "RESOLVED" },
  });
  assert.equal(pending[1].url.searchParams.get("status"), "RESOLVED");
  await act(async () => pending[1].resolve(json({ message: "RESOLVED unavailable" }, 500)));
  assert.match(screen.getByRole("alert").textContent ?? "", /RESOLVED unavailable/);
  assert.equal(Boolean(screen.queryByText(/task-OPEN-1/)), false);
  assert.equal(Boolean(screen.queryByText("3 cảnh báo")), false);
  assert.equal(Boolean(screen.queryByText("Không có cảnh báo phù hợp.")), false);
});

test("a valid response can finish loading when each refresh takes over 30 seconds", async () => {
  const originalInterval = window.setInterval;
  let refresh: () => void = () => { throw new Error("Missing refresh timer"); };
  window.setInterval = ((callback: () => void, ms: number) => {
    assert.equal(ms, 30_000);
    refresh = callback;
    return 1;
  }) as typeof window.setInterval;
  try {
    const pending = controlledFeed();
    render(<NotificationsPage />);
    // At t=30, 60, 90 the timer fires just before the preceding response.
    for (let i = 0; i < 3; i++) {
      act(() => refresh());
      assert.equal(pending.length, i + 2);
      await act(async () => pending[i].resolve(feed("OPEN", 1, i + 1)));
      assert.equal(Boolean(screen.queryByText("Đang tải cảnh báo…")), false);
      assert.ok(screen.getByText(/task-OPEN-1/));
      assert.ok(screen.getByText(`${i + 1} cảnh báo`));
    }
    // A failed refresh can keep data only for this same status and page.
    await act(async () => pending[3].resolve(json({ message: "Refresh failed" }, 500)));
    assert.match(screen.getByRole("alert").textContent ?? "", /Refresh failed/);
    assert.ok(screen.getByText("3 cảnh báo"));
    act(() => refresh());
    await act(async () => pending[4].resolve(feed("OPEN", 1, 4)));
    assert.equal(Boolean(screen.queryByRole("alert")), false);
    assert.ok(screen.getByText("4 cảnh báo"));
  } finally {
    cleanup();
    window.setInterval = originalInterval;
  }
});
