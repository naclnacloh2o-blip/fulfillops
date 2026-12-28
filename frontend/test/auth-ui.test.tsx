import { JSDOM } from "jsdom";
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import React from "react";

const nativeFetch = globalThis.fetch;
const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost:5173/",
});
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  location: dom.window.location,
  Event: dom.window.Event,
  DOMException: dom.window.DOMException,
});
Object.defineProperty(globalThis, "navigator", {
  value: dom.window.navigator,
  configurable: true,
});
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;
const { render, screen, fireEvent, cleanup, waitFor, within } =
  await import("@testing-library/react");
const { App } = await import("../src/app/App");
const { saveThemePreference } = await import("../src/shared/ui/theme");
const session = {
  user: { id: "demo", username: "warehouse01", role: "WAREHOUSE_STAFF" },
  session_expires_at: "2099-01-01T00:00:00.000Z",
};
const json = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), {
    status,
    headers: { "Content-Type": "application/json" },
  });

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
  document.cookie = "fulfillops_csrf=; Max-Age=0; path=/";
  try {
    window.localStorage.removeItem("fulfillops-theme");
  } catch {
    // Một số ca kiểm thử chủ động mô phỏng trình duyệt chặn Storage.
  }
  delete document.documentElement.dataset.theme;
  document.documentElement.style.colorScheme = "";
});

test("giao diện login → workspace đúng role → logout với CSRF", async () => {
  let logoutCsrf: string | null = null;
  globalThis.fetch = async (input, init) => {
    const path = String(input);
    if (path === "/api/auth/me")
      return json({ code: "AUTHENTICATION_REQUIRED" }, 401);
    if (path === "/api/auth/login") {
      assert.deepEqual(JSON.parse(String(init?.body)), {
        username: "warehouse01",
        password: "demo",
      });
      document.cookie = "fulfillops_csrf=test-csrf; path=/";
      return json(session);
    }
    if (path === "/api/auth/logout") {
      logoutCsrf = new Headers(init?.headers).get("X-CSRF-Token");
      return new Response(null, { status: 204 });
    }
    if (path.startsWith("/api/orders?")) {
      return json({
        items: [
          {
            id: "o1",
            order_code: "dh-ui-001",
            status: "DRAFT",
            item_type_count: 1,
          },
        ],
        pagination: { page: 1, page_size: 20, total_items: 1, total_pages: 1 },
      });
    }
    throw new Error(`unexpected request ${path}`);
  };
  render(<App />);
  const user = await screen.findByLabelText("Tên đăng nhập");
  fireEvent.change(user, { target: { value: "warehouse01" } });
  fireEvent.change(screen.getByLabelText("Mật khẩu"), {
    target: { value: "demo" },
  });
  fireEvent.click(screen.getByRole("button", { name: /đăng nhập/i }));
  assert.ok(await screen.findByText(/Xin chào, warehouse01/));
  assert.ok(screen.getAllByText("Nhân viên kho").length);
  assert.ok(screen.getAllByRole("link", { name: /kho & tồn kho/i }).length);
  fireEvent.click(screen.getByRole("link", { name: /^đơn hàng$/i }));
  assert.ok(await screen.findByText("dh-ui-001"));
  assert.equal(screen.queryByRole("button", { name: /tạo đơn/i }), null);
  fireEvent.click(screen.getByRole("button", { name: /đăng xuất/i }));
  assert.ok(await screen.findByLabelText("Tên đăng nhập"));
  assert.equal(logoutCsrf, "test-csrf");
});

test("dark mode follows the saved choice across app reloads", async () => {
  globalThis.fetch = async (input) => {
    const path = String(input);
    if (path === "/api/auth/me") return json(session);
    if (path === "/api/health" || path === "/api/health/database")
      return json({ status: "ok" });
    throw new Error(`unexpected request ${path}`);
  };

  render(<App />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Chuyển sang giao diện tối" }),
  );
  await waitFor(() =>
    assert.equal(document.documentElement.dataset.theme, "dark"),
  );
  assert.equal(window.localStorage.getItem("fulfillops-theme"), "dark");

  cleanup();
  render(<App />);
  assert.ok(
    await screen.findByRole("button", { name: "Chuyển sang giao diện sáng" }),
  );
  assert.equal(document.documentElement.dataset.theme, "dark");
});

test("dark mode follows the system choice when no preference was saved", async () => {
  const previousMatchMedia = window.matchMedia;
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: (query: string) => ({
      matches: query === "(prefers-color-scheme: dark)",
      media: query,
      addEventListener() {},
      removeEventListener() {},
    }),
  });
  try {
    globalThis.fetch = async () =>
      json({ code: "AUTHENTICATION_REQUIRED" }, 401);
    render(<App />);
    assert.ok(
      await screen.findByRole("button", { name: "Chuyển sang giao diện sáng" }),
    );
    assert.equal(document.documentElement.dataset.theme, "dark");
    assert.equal(window.localStorage.getItem("fulfillops-theme"), null);
  } finally {
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: previousMatchMedia,
    });
  }
});

test("blocked Storage keeps the app usable and the manual theme in memory", async () => {
  const storageDescriptor = Object.getOwnPropertyDescriptor(
    window,
    "localStorage",
  );
  assert.ok(storageDescriptor);
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    get() {
      throw new DOMException("Storage blocked", "SecurityError");
    },
  });
  try {
    globalThis.fetch = async () =>
      json({ code: "AUTHENTICATION_REQUIRED" }, 401);
    render(<App />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Chuyển sang giao diện tối" }),
    );
    assert.ok(
      await screen.findByRole("button", { name: "Chuyển sang giao diện sáng" }),
    );
    assert.equal(document.documentElement.dataset.theme, "dark");
    assert.ok(screen.getByLabelText("Tên đăng nhập"));
  } finally {
    Object.defineProperty(window, "localStorage", storageDescriptor);
  }
});

test("failed Storage reads and writes keep the app usable", async () => {
  const storageDescriptor = Object.getOwnPropertyDescriptor(
    window,
    "localStorage",
  );
  assert.ok(storageDescriptor);
  const blockedStorage = {
    getItem() {
      throw new DOMException("Storage blocked", "SecurityError");
    },
    setItem() {
      throw new DOMException("Storage blocked", "SecurityError");
    },
    removeItem() {
      throw new DOMException("Storage blocked", "SecurityError");
    },
  } as unknown as Storage;
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    get() {
      return blockedStorage;
    },
  });
  try {
    assert.doesNotThrow(() => saveThemePreference("system"));
    globalThis.fetch = async () =>
      json({ code: "AUTHENTICATION_REQUIRED" }, 401);
    render(<App />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Chuyển sang giao diện tối" }),
    );
    assert.ok(
      await screen.findByRole("button", { name: "Chuyển sang giao diện sáng" }),
    );
    assert.equal(document.documentElement.dataset.theme, "dark");
    assert.ok(screen.getByLabelText("Tên đăng nhập"));
  } finally {
    Object.defineProperty(window, "localStorage", storageDescriptor);
  }
});

test("TC-038: workspace reports the API and database states independently", async () => {
  globalThis.fetch = async (input) => {
    const path = String(input);
    if (path === "/api/auth/me") {
      return json({
        ...session,
        user: { id: "co", username: "coordinator01", role: "COORDINATOR" },
      });
    }
    if (path === "/api/health") return json({ status: "ok" });
    if (path === "/api/health/database")
      return json({ code: "DATABASE_UNAVAILABLE" }, 503);
    throw new Error("unexpected request " + path);
  };
  render(<App />);
  await waitFor(() => {
    const state = screen.getByRole("status");
    assert.match(state.textContent ?? "", /Backend: Sẵn sàng/);
    assert.match(state.textContent ?? "", /PostgreSQL: Chưa sẵn sàng/);
  });
});

test("khôi phục phiên qua me khi tải lại và hiển thị lỗi kết nối", async () => {
  globalThis.fetch = async () => json(session);
  render(<App />);
  assert.ok(await screen.findByText(/Xin chào, warehouse01/));
  cleanup();
  globalThis.fetch = async () => {
    throw new Error("offline");
  };
  render(<App />);
  await waitFor(() => assert.ok(screen.getByText("Chưa thể kết nối")));
  assert.ok(screen.getByRole("button", { name: /thử lại/i }));
});

test("Admin xem cảnh báo nhiệm vụ và cập nhật tài khoản theo version", async () => {
  const adminSession = {
    user: { id: "admin-1", username: "admin01", role: "ADMIN" },
    session_expires_at: "2099-01-01T00:00:00.000Z",
  };
  let user = {
    id: "user-1",
    username: "warehouse01",
    full_name: "Nhân viên kho",
    role: "WAREHOUSE_STAFF",
    warehouse_id: "warehouse-1",
    warehouse_code: "HCM-01",
    active: true,
    last_login_at: null,
    active_nonterminal_task_count: 2,
    version: 4,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  };
  let patchBody: Record<string, unknown> | null = null;
  globalThis.fetch = async (input, init) => {
    const path = String(input);
    if (path === "/api/auth/me") return json(adminSession);
    if (path.startsWith("/api/admin/users?") && !init?.method) {
      return json({
        items: [user],
        pagination: {
          page: 1,
          page_size: 20,
          total_items: 1,
          total_pages: 1,
        },
      });
    }
    if (path === "/api/admin/users/user-1" && init?.method === "PATCH") {
      patchBody = JSON.parse(String(init.body));
      user = { ...user, full_name: "Nguyễn Văn Kho", version: 5 };
      return json(user);
    }
    throw new Error(`unexpected request ${path}`);
  };

  render(<App />);
  assert.ok(await screen.findByText(/Xin chào, admin01/));
  fireEvent.click(screen.getByRole("link", { name: /^tài khoản nội bộ$/i }));
  assert.ok(await screen.findByText("warehouse01"));
  fireEvent.click(screen.getByRole("button", { name: "Xem / sửa" }));
  assert.ok(await screen.findByText(/Còn 2 nhiệm vụ kho đang mở/));
  const fullNameInputs = screen.getAllByLabelText("Họ tên");
  fireEvent.change(fullNameInputs.at(-1)!, {
    target: { value: "Nguyễn Văn Kho" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));
  await waitFor(() =>
    assert.deepEqual(patchBody, {
      expected_version: 4,
      full_name: "Nguyễn Văn Kho",
    }),
  );
  assert.ok(await screen.findByText(/Đã cập nhật tài khoản/));
});

test("khóa và mở khóa báo tại khung chi tiết, tải lại cập nhật số nhiệm vụ còn mở", async () => {
  const { AdminPage } = await import("../src/features/admin/AdminPage");
  let filteredOut = false;
  let user = {
    id: "staff-1", username: "kho1", full_name: null, role: "WAREHOUSE_STAFF",
    active: true, version: 1, active_nonterminal_task_count: 2,
    warehouse_code: "kho-a", last_login_at: null,
  };
  globalThis.fetch = async (input, init) => {
    if (String(input).startsWith("/api/admin/users?")) {
      return json({ items: filteredOut ? [] : [user], pagination: { total_pages: 1 } });
    }
    assert.equal(String(input), "/api/admin/users/staff-1");
    if (!init?.method) return json(user);
    assert.equal(init?.method, "PATCH");
    const changes = JSON.parse(String(init.body));
    if (changes.role) {
      return json({ code: "ACTIVE_TASK_HANDOFF_REQUIRED", message: "Cần bàn giao trước." }, 409);
    }
    user = { ...user, active: changes.active, version: user.version + 1 };
    return json(user);
  };
  render(<AdminPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Xem / sửa" }));
  const detail = within(screen.getByRole("region", { name: "Chi tiết: kho1" }));
  const save = detail.getByRole("button", { name: "Lưu thay đổi" });
  const role = detail.getByLabelText("Vai trò");
  const active = detail.getByLabelText("Trạng thái");
  fireEvent.change(role, { target: { value: "COORDINATOR" } });
  fireEvent.click(save);
  assert.equal((await detail.findByRole("alert")).textContent, "Cần bàn giao trước.");
  fireEvent.change(role, { target: { value: "WAREHOUSE_STAFF" } });
  fireEvent.change(active, { target: { value: "false" } });
  assert.equal(detail.queryByText(/Đã khóa tài khoản/), null);
  fireEvent.click(save);
  assert.ok(await detail.findByText(/Đã khóa tài khoản kho1/));
  assert.equal(detail.queryByRole("alert"), null);
  assert.equal(detail.queryByText(/Có thể khóa tài khoản/), null);
  assert.ok(detail.getByText(/Còn 2 nhiệm vụ kho đang mở/));
  const reload = screen.getByRole("button", { name: "Tải lại" }) as HTMLButtonElement;
  await waitFor(() => assert.equal(reload.disabled, false));
  for (const count of [1, 0]) {
    filteredOut = count === 0;
    user = { ...user, active_nonterminal_task_count: count };
    if (count) fireEvent.click(reload);
    else fireEvent(window, new Event("focus"));
    if (count) assert.ok(await detail.findByText(/Còn 1 nhiệm vụ kho đang mở/));
    else await waitFor(() => assert.ok(!detail.queryByText(/nhiệm vụ kho đang mở/)));
  }
  assert.ok(detail.getByText(/Không còn nhiệm vụ mở/));
  assert.ok(screen.getByText("Không tìm thấy tài khoản"));
  fireEvent.change(active, { target: { value: "true" } });
  fireEvent.click(save);
  assert.ok(await detail.findByText(/Đã mở khóa tài khoản kho1/));
  assert.equal(detail.queryByText(/Đã khóa tài khoản/), null);
});

test("trang chủ điều phối mô tả hộp thông báo đúng nghiệp vụ chỉ đọc", async () => {
  globalThis.fetch = async (input) => {
    const path = String(input);
    if (path === "/api/auth/me") {
      return json({
        ...session,
        user: { id: "co", username: "coordinator01", role: "COORDINATOR" },
      });
    }
    if (path === "/api/health" || path === "/api/health/database") {
      return json({ status: "ok" });
    }
    throw new Error(`unexpected request ${path}`);
  };
  render(<App />);
  assert.ok(await screen.findByText("Xem các cảnh báo vận hành mới (chỉ đọc)."));
  assert.equal(screen.queryByText(/Xem và xử lý các cảnh báo/), null);
});

test(
  "React DOM kết nối Vite → NestJS → PostgreSQL với ba role",
  { skip: !process.env.AUTH_UI_REAL_BASE_URL },
  async () => {
    const base = process.env.AUTH_UI_REAL_BASE_URL!;
    if (!/^http:\/\/(localhost|127\.0\.0\.1):[0-9]+$/.test(base))
      throw new Error("Chỉ được test trên server local.");
    const browserUrl = "http://localhost:5173";
    const cookieJar = dom.cookieJar;
    globalThis.fetch = async (input, init) => {
      const path = String(input);
      const headers = new Headers(init?.headers);
      const cookie = cookieJar.getCookieStringSync(browserUrl);
      if (cookie) headers.set("cookie", cookie);
      if ((init?.method ?? "GET").toUpperCase() !== "GET")
        headers.set("origin", browserUrl);
      const result = await nativeFetch(`${base}${path}`, { ...init, headers });
      for (const setCookie of result.headers.getSetCookie())
        cookieJar.setCookieSync(setCookie, browserUrl);
      return result;
    };
    for (const [username, roleLabel] of [
      ["coordinator01", "Điều phối viên"],
      ["warehouse01", "Nhân viên kho"],
    ]) {
      render(<App />);
      fireEvent.change(await screen.findByLabelText("Tên đăng nhập"), {
        target: { value: username },
      });
      fireEvent.change(screen.getByLabelText("Mật khẩu"), {
        target: {
          value:
            process.env.FULFILLOPS_DEMO_PASSWORD || "FulfillOps-Demo-2026!",
        },
      });
      fireEvent.click(screen.getByRole("button", { name: /đăng nhập/i }));
      assert.ok(
        await screen.findByText(
          new RegExp(`Xin chào, ${username}`),
          {},
          { timeout: 10000 },
        ),
      );
      assert.ok(screen.getAllByText(roleLabel).length > 0);
      cleanup();
      render(<App />);
      assert.ok(
        await screen.findByText(
          new RegExp(`Xin chào, ${username}`),
          {},
          { timeout: 10000 },
        ),
      );
      fireEvent.click(screen.getByRole("button", { name: /đăng xuất/i }));
      assert.ok(
        await screen.findByLabelText("Tên đăng nhập", {}, { timeout: 10000 }),
      );
      cleanup();
      window.history.replaceState(null, "", "/");
    }
    globalThis.fetch = nativeFetch;
  },
);

test("phiên được kiểm tra lại khi quay lại tab, chống gọi trùng và chỉ thoát khi 401", async () => {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    value: "visible",
  });
  let mode: "current" | "changed" | "pending" | "offline" | "revoked" =
    "current";
  let meCalls = 0;
  let resolvePending: ((response: Response) => void) | null = null;
  const changedSession = {
    ...session,
    user: { id: "demo", username: "warehouse01", role: "COORDINATOR" as const },
  };
  globalThis.fetch = async (input) => {
    const path = String(input);
    if (path === "/api/auth/me") {
      meCalls += 1;
      if (mode === "pending")
        return new Promise<Response>((resolve) => {
          resolvePending = resolve;
        });
      if (mode === "offline") throw new Error("offline");
      if (mode === "revoked")
        return json({ code: "AUTHENTICATION_REQUIRED" }, 401);
      return json(mode === "changed" ? changedSession : session);
    }
    if (path === "/api/health" || path === "/api/health/database")
      return json({ status: "ok" });
    throw new Error(`unexpected request ${path}`);
  };

  render(<App />);
  assert.ok(await screen.findByText(/Xin chào, warehouse01/));
  assert.equal(meCalls, 1);

  mode = "pending";
  window.dispatchEvent(new Event("focus"));
  window.dispatchEvent(new Event("focus"));
  await waitFor(() => assert.ok(resolvePending));
  assert.equal(meCalls, 2);
  resolvePending!(json(session));
  await waitFor(() => assert.equal(screen.getAllByText("Nhân viên kho").length > 0, true));

  mode = "changed";
  window.dispatchEvent(new Event("focus"));
  await waitFor(() => assert.ok(screen.getAllByText("Điều phối viên").length > 0));

  const callsBeforeOffline = meCalls;
  mode = "offline";
  document.dispatchEvent(new Event("visibilitychange"));
  await waitFor(() => assert.equal(meCalls, callsBeforeOffline + 1));
  assert.ok(screen.getByText(/Xin chào, warehouse01/));
  assert.ok(screen.getAllByText("Điều phối viên").length > 0);

  mode = "revoked";
  window.dispatchEvent(new Event("focus"));
  assert.ok(await screen.findByLabelText("Tên đăng nhập"));
  assert.ok(screen.getByText(/Phiên đăng nhập đã hết hạn/));
});
