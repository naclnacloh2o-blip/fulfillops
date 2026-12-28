import React, { useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError } from "../../shared/api/client";
import { EmptyState, StatusBadge } from "../../shared/ui/ops-ui";
import type { Role } from "../auth/auth-api";
import { adminApi, type AdminUser, type ManagedRole } from "./admin-api";

const managedRoles: ManagedRole[] = ["ADMIN", "COORDINATOR", "WAREHOUSE_STAFF"];
const roleLabels: Record<Role, string> = {
  ADMIN: "Quản trị viên",
  COORDINATOR: "Điều phối viên",
  WAREHOUSE_STAFF: "Nhân viên kho",
  DRIVER: "Tài xế cũ (chỉ đọc)",
};

function errorMessage(error: unknown) {
  return error instanceof ApiError || error instanceof Error
    ? error.message
    : "Không thể hoàn tất thao tác.";
}

function formatTime(value: string | null) {
  return value
    ? new Intl.DateTimeFormat("vi-VN", {
        dateStyle: "short",
        timeStyle: "short",
      }).format(new Date(value))
    : "Chưa đăng nhập";
}

export function AdminPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [filters, setFilters] = useState({
    q: "",
    role: "",
    active: "",
    page: 1,
  });
  const [totalPages, setTotalPages] = useState(0);
  const [listRevision, setListRevision] = useState(0);
  const [selected, setSelected] = useState<AdminUser | null>(null);
  const [createForm, setCreateForm] = useState({
    username: "",
    full_name: "",
    password: "",
    role: "COORDINATOR" as ManagedRole,
  });
  const [editForm, setEditForm] = useState({
    full_name: "",
    role: "COORDINATOR" as ManagedRole,
    active: true,
    new_password: "",
  });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editFeedback, setEditFeedback] = useState<{
    kind: "alert" | "status";
    code?: string;
    message: string;
  } | null>(null);

  const detailRef = useRef<HTMLElement>(null);
  const selectedId = selected?.id;
  useEffect(() => {
    if (selectedId) detailRef.current?.scrollIntoView?.({ block: "start" });
  }, [selectedId]);

  useEffect(() => {
    function refresh() {
      if (!busy) setListRevision((value) => value + 1);
    }
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [busy]);

  function chooseUser(user: AdminUser) {
    setEditFeedback(null);
    setSelected(user);
    if (user.role !== "DRIVER") {
      setEditForm({
        full_name: user.full_name ?? "",
        role: user.role,
        active: user.active,
        new_password: "",
      });
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    void adminApi.listUsers(filters, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setUsers(result.items);
        setTotalPages(result.pagination.total_pages);
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) setError(errorMessage(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [filters, listRevision]);

  useEffect(() => {
    if (!selectedId || loading || busy) return;
    const controller = new AbortController();
    const syncCount = (fresh: AdminUser) => {
      if (controller.signal.aborted) return;
      // Keep unsaved edits and the original version for optimistic locking.
      setSelected((current) =>
        current?.id === fresh.id && current.version === fresh.version ? fresh : current,
      );
    };
    const row = users.find((user) => user.id === selectedId);
    if (row) syncCount(row);
    else {
      // Locking an account may remove it from the active-only list.
      void adminApi.getUser(selectedId, controller.signal).then(syncCount).catch((err) => {
        if (!controller.signal.aborted) setError(errorMessage(err));
      });
    }
    return () => controller.abort();
  }, [users, selectedId, loading, busy]);

  useEffect(() => {
    if (selected?.active_nonterminal_task_count === 0) {
      setEditFeedback((feedback) => feedback?.code === "ACTIVE_TASK_HANDOFF_REQUIRED" ? null : feedback);
    }
  }, [selected?.active_nonterminal_task_count]);

  async function createUser(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const created = await adminApi.createUser({
        username: createForm.username.trim(),
        full_name: createForm.full_name.trim() || undefined,
        password: createForm.password,
        role: createForm.role,
      });
      setCreateForm({
        username: "",
        full_name: "",
        password: "",
        role: "COORDINATOR",
      });
      setNotice("Đã tạo tài khoản.");
      chooseUser(created);
      setListRevision((value) => value + 1);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function updateUser(event: FormEvent) {
    event.preventDefault();
    if (!selected || selected.role === "DRIVER") return;
    const fullName = editForm.full_name.trim() || null;
    const changes = {
      ...(fullName !== selected.full_name ? { full_name: fullName } : {}),
      ...(editForm.role !== selected.role ? { role: editForm.role } : {}),
      ...(editForm.active !== selected.active
        ? { active: editForm.active }
        : {}),
      ...(editForm.new_password ? { new_password: editForm.new_password } : {}),
    };
    if (Object.keys(changes).length === 0) {
      setEditFeedback({ kind: "status", message: "Chưa có thay đổi cần lưu." });
      return;
    }
    setBusy(true);
    setEditFeedback(null);
    setError("");
    setNotice("");
    try {
      const updated = await adminApi.updateUser(selected.id, {
        expected_version: selected.version,
        ...changes,
      });
      chooseUser(updated);
      let message = `Đã cập nhật tài khoản ${updated.username}.`;
      if (updated.active !== selected.active) {
        message = updated.active
          ? `Đã mở khóa tài khoản ${updated.username}. Người dùng cần đăng nhập lại.`
          : `Đã khóa tài khoản ${updated.username}. Các phiên đăng nhập cũ đã bị thu hồi.`;
      }
      if (updated.role !== selected.role) {
        message += ` Vai trò mới của ${updated.username} là ${roleLabels[updated.role]}.`;
      }
      setEditFeedback({ kind: "status", message });
      setListRevision((value) => value + 1);
    } catch (err) {
      setEditFeedback({
        kind: "alert",
        code: err instanceof ApiError ? err.code : undefined,
        message: errorMessage(err),
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="management-page" aria-labelledby="admin-title">
      <div className="content-head">
        <div>
          <span className="eyebrow">
            <span className="dot" /> QUẢN TRỊ HỆ THỐNG
          </span>
          <h1 id="admin-title">Tài khoản nội bộ</h1>
          <p>Tạo, tra cứu và cập nhật quyền truy cập của nhân sự vận hành.</p>
        </div>
      </div>

      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="notice" role="status">
          {notice}
        </div>
      )}

      <section className="ops-card" aria-labelledby="create-user-title">
        <div className="ops-card__header">
          <div>
            <h2 id="create-user-title">Tạo tài khoản</h2>
            <p className="ops-card__desc">
              Tài khoản mới được kích hoạt ngay sau khi tạo.
            </p>
          </div>
        </div>
        <form onSubmit={(event) => void createUser(event)}>
          <div className="ops-grid ops-grid--4">
            <label>
              Tên đăng nhập
              <input
                required
                minLength={3}
                maxLength={50}
                value={createForm.username}
                onChange={(event) =>
                  setCreateForm({ ...createForm, username: event.target.value })
                }
              />
            </label>
            <label>
              Họ tên
              <input
                maxLength={200}
                value={createForm.full_name}
                onChange={(event) =>
                  setCreateForm({
                    ...createForm,
                    full_name: event.target.value,
                  })
                }
              />
            </label>
            <label>
              Mật khẩu
              <input
                required
                type="password"
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                value={createForm.password}
                onChange={(event) =>
                  setCreateForm({ ...createForm, password: event.target.value })
                }
              />
            </label>
            <label>
              Vai trò
              <select
                value={createForm.role}
                onChange={(event) =>
                  setCreateForm({
                    ...createForm,
                    role: event.target.value as ManagedRole,
                  })
                }
              >
                {managedRoles.map((role) => (
                  <option key={role} value={role}>
                    {roleLabels[role]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="ops-card__footer">
            <span className="ops-card__desc">
              Mật khẩu cần có tối thiểu 12 ký tự.
            </span>
            <div className="ops-card__footer-end">
              <button className="primary-button compact" disabled={busy}>
                Tạo tài khoản
              </button>
            </div>
          </div>
        </form>
      </section>

      <section className="ops-card" aria-labelledby="user-list-title">
        <div className="ops-card__header">
          <div>
            <h2 id="user-list-title">Danh sách tài khoản</h2>
            <p className="ops-card__desc">
              Lọc theo tên, vai trò hoặc trạng thái hoạt động.
            </p>
          </div>
          <button
            type="button"
            className="secondary-button"
            disabled={loading}
            onClick={() => setListRevision((value) => value + 1)}
          >
            Tải lại
          </button>
        </div>
        <div className="ops-grid">
          <label>
            Tìm tài khoản
            <input
              type="search"
              placeholder="Tên đăng nhập hoặc họ tên"
              value={filters.q}
              onChange={(event) =>
                setFilters({ ...filters, q: event.target.value, page: 1 })
              }
            />
          </label>
          <label>
            Vai trò
            <select
              value={filters.role}
              onChange={(event) =>
                setFilters({ ...filters, role: event.target.value, page: 1 })
              }
            >
              <option value="">Tất cả vai trò</option>
              {Object.entries(roleLabels).map(([role, label]) => (
                <option key={role} value={role}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Trạng thái
            <select
              value={filters.active}
              onChange={(event) =>
                setFilters({ ...filters, active: event.target.value, page: 1 })
              }
            >
              <option value="">Tất cả trạng thái</option>
              <option value="true">Đang hoạt động</option>
              <option value="false">Đã khóa</option>
            </select>
          </label>
        </div>

        {loading && users.length === 0 ? (
          <p role="status">Đang tải tài khoản…</p>
        ) : users.length === 0 ? (
          <EmptyState
            compact
            title="Không tìm thấy tài khoản"
            description="Thử thay đổi bộ lọc hoặc từ khóa tìm kiếm."
          />
        ) : (
          <div className="table-scroll" style={{ marginTop: 18 }}>
            <table className="management-table">
              <thead>
                <tr>
                  <th>Tài khoản</th>
                  <th>Vai trò</th>
                  <th>Nhiệm vụ mở</th>
                  <th>Trạng thái</th>
                  <th>Đăng nhập gần nhất</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <strong>{user.username}</strong>
                      <small className="transport-secondary">
                        {user.full_name ?? "Chưa đặt họ tên"}
                      </small>
                      <button
                        type="button"
                        className="text-button"
                        disabled={busy || loading}
                        onClick={() => chooseUser(user)}
                      >
                        Xem / sửa
                      </button>
                    </td>
                    <td>{roleLabels[user.role]}</td>
                    <td>{user.active_nonterminal_task_count}</td>
                    <td>
                      <StatusBadge
                        tone={user.active ? "success" : "danger"}
                        label={user.active ? "Đang hoạt động" : "Đã khóa"}
                      />
                    </td>
                    <td>{formatTime(user.last_login_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="pagination">
            <button
              type="button"
              disabled={filters.page <= 1}
              onClick={() => setFilters({ ...filters, page: filters.page - 1 })}
            >
              Trang trước
            </button>
            <span>
              Trang {filters.page}/{totalPages}
            </span>
            <button
              type="button"
              disabled={filters.page >= totalPages}
              onClick={() => setFilters({ ...filters, page: filters.page + 1 })}
            >
              Trang sau
            </button>
          </div>
        )}
      </section>

      {selected && (
        <section ref={detailRef} className="ops-card" aria-labelledby="user-detail-title">
          <div className="ops-card__header">
            <div>
              <h2 id="user-detail-title">Chi tiết: {selected.username}</h2>
              <p className="ops-card__desc">
                Phiên bản dữ liệu {selected.version} · Kho hiện tại:{" "}
                {selected.warehouse_code ?? "Không gắn kho"}
              </p>
            </div>
            <button
              type="button"
              className="secondary-button"
              onClick={() => setSelected(null)}
            >
              Đóng
            </button>
          </div>

          {selected.role === "WAREHOUSE_STAFF" && selected.active_nonterminal_task_count === 0 && (
            <p className="field-hint">Không còn nhiệm vụ mở. Có thể đổi vai trò.</p>
          )}
          {selected.active_nonterminal_task_count > 0 && (
            <div
              className="exception-panel exception-panel--warning"
              role="status"
            >
              <div className="exception-panel__head">
                <strong>
                  Còn {selected.active_nonterminal_task_count} nhiệm vụ kho đang
                  mở
                </strong>
              </div>
              <p>
                {selected.active
                  ? "Có thể khóa tài khoản ngay."
                  : "Tài khoản đã khóa. Các nhiệm vụ vẫn thuộc nhân viên này."}{" "}
                Điều phối viên cần chuyển giao từng nhiệm vụ còn mở trước khi
                đổi vai trò.
              </p>
            </div>
          )}

          {selected.role === "DRIVER" ? (
            <div className="notice" role="status">
              Tài khoản tài xế cũ được giữ để tra cứu lịch sử và không thể cập
              nhật tại đây.
            </div>
          ) : (
            <form
              onSubmit={(event) => void updateUser(event)}
              onChange={() => setEditFeedback(null)}
            >
              <div className="ops-grid ops-grid--2">
                <label>
                  Họ tên
                  <input
                    maxLength={200}
                    value={editForm.full_name}
                    onChange={(event) =>
                      setEditForm({
                        ...editForm,
                        full_name: event.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  Vai trò
                  <select
                    value={editForm.role}
                    onChange={(event) =>
                      setEditForm({
                        ...editForm,
                        role: event.target.value as ManagedRole,
                      })
                    }
                  >
                    {managedRoles.map((role) => (
                      <option key={role} value={role}>
                        {roleLabels[role]}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Trạng thái
                  <select
                    value={String(editForm.active)}
                    onChange={(event) =>
                      setEditForm({
                        ...editForm,
                        active: event.target.value === "true",
                      })
                    }
                  >
                    <option value="true">Đang hoạt động</option>
                    <option value="false">Đã khóa</option>
                  </select>
                </label>
                <label>
                  Đặt lại mật khẩu
                  <input
                    type="password"
                    autoComplete="new-password"
                    minLength={12}
                    maxLength={128}
                    placeholder="Để trống nếu không đổi"
                    value={editForm.new_password}
                    onChange={(event) =>
                      setEditForm({
                        ...editForm,
                        new_password: event.target.value,
                      })
                    }
                  />
                </label>
              </div>
              {editFeedback && (
                <div
                  className={editFeedback.kind === "alert" ? "form-error" : "notice"}
                  role={editFeedback.kind}
                >
                  {editFeedback.message}
                </div>
              )}
              <div className="ops-card__footer">
                <span className="ops-card__desc">
                  Đổi vai trò, trạng thái hoặc mật khẩu sẽ thu hồi các phiên
                  đang mở.
                </span>
                <div className="ops-card__footer-end">
                  <button className="primary-button compact" disabled={busy}>
                    Lưu thay đổi
                  </button>
                </div>
              </div>
            </form>
          )}
        </section>
      )}
    </section>
  );
}
