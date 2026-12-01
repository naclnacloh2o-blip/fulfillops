import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ApiError } from "../../shared/api/client";
import type { Role } from "../auth/auth-api";
import { adminApi, type AdminUser, type Carrier } from "./admin-api";

const roles: Exclude<Role, "DRIVER">[] = [
  "ADMIN",
  "COORDINATOR",
  "WAREHOUSE_STAFF",
];
const roleLabel: Record<Role, string> = {
  ADMIN: "Quản trị",
  COORDINATOR: "Điều phối",
  WAREHOUSE_STAFF: "Nhân viên kho",
  DRIVER: "Tài xế lịch sử",
};
function message(error: unknown) {
  return error instanceof ApiError || error instanceof Error
    ? error.message
    : "Không thể hoàn tất thao tác.";
}

export function AdminPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [carriers, setCarriers] = useState<Carrier[]>([]);
  const [userFilter, setUserFilter] = useState({
    q: "",
    page: 1,
    role: "",
    active: "",
  });
  const [carrierFilter, setCarrierFilter] = useState({
    q: "",
    page: 1,
    active: "",
    capacity_configured: "",
  });
  const [userPages, setUserPages] = useState(0);
  const [carrierPages, setCarrierPages] = useState(0);
  const [userEdit, setUserEdit] = useState<{
    user: AdminUser;
    name: string;
    password: string;
  } | null>(null);
  const [carrierEdit, setCarrierEdit] = useState<{
    carrier: Carrier;
    name: string;
    limit: string;
  } | null>(null);
  const [userForm, setUserForm] = useState({
    username: "",
    full_name: "",
    password: "",
    role: "COORDINATOR" as Exclude<Role, "DRIVER">,
  });
  const [carrierForm, setCarrierForm] = useState({
    code: "",
    name: "",
    limit: "",
    active: true,
  });
  const [reason, setReason] = useState("Cập nhật cấu hình demo");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const load = useCallback(async () => {
    const [userPage, carrierPage] = await Promise.all([
      adminApi.listUsers(userFilter),
      adminApi.listCarriers(carrierFilter),
    ]);
    setUsers(userPage.items);
    setCarriers(carrierPage.items);
    setUserPages(userPage.pagination.total_pages);
    setCarrierPages(Math.ceil(carrierPage.total / carrierPage.page_size));
  }, [userFilter, carrierFilter]);
  useEffect(() => {
    void load().catch((err) => setError(message(err)));
  }, [load]);

  async function createUser(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await adminApi.createUser({
        ...userForm,
        full_name: userForm.full_name.trim() || undefined,
      });
      setUserForm({
        username: "",
        full_name: "",
        password: "",
        role: "COORDINATOR",
      });
      await load();
      setNotice("Đã tạo tài khoản.");
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }
  async function createCarrier(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await adminApi.createCarrier({
        code: carrierForm.code,
        name: carrierForm.name,
        active: carrierForm.active,
        daily_lot_limit:
          carrierForm.limit === "" ? null : Number(carrierForm.limit),
        reason,
      });
      setCarrierForm({ code: "", name: "", limit: "", active: true });
      await load();
      setNotice("Đã tạo đối tác giao hàng.");
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }
  async function patchUser(
    user: AdminUser,
    values: {
      active?: boolean;
      role?: Exclude<Role, "DRIVER">;
      full_name?: string | null;
      new_password?: string;
    },
  ) {
    setBusy(true);
    setError("");
    try {
      await adminApi.updateUser(user.id, {
        expected_version: user.version,
        ...values,
      });
      await load();
      setUserEdit(null);
      setNotice("Đã cập nhật tài khoản.");
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }
  async function patchCarrier(
    carrier: Carrier,
    values: {
      active?: boolean;
      daily_lot_limit?: number | null;
      name?: string;
    },
  ) {
    setBusy(true);
    setError("");
    try {
      await adminApi.updateCarrier(carrier.id, {
        expected_version: carrier.version,
        ...values,
        reason,
      });
      await load();
      setCarrierEdit(null);
      setNotice("Đã cập nhật đối tác.");
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="management-page" aria-labelledby="admin-title">
      <div className="content-head">
        <div>
          <span className="eyebrow pink">VẬN CHUYỂN GIẢ LẬP · QUẢN TRỊ</span>
          <h1 id="admin-title">Tài khoản và đối tác</h1>
          <p>Quản lý đúng ba vai trò vận hành và giới hạn số lô theo ngày.</p>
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
      <section className="management-card">
        <h2>Tạo tài khoản</h2>
        <form
          className="management-form"
          onSubmit={(event) => void createUser(event)}
        >
          <label>
            Tên đăng nhập
            <input
              required
              minLength={3}
              maxLength={50}
              value={userForm.username}
              onChange={(e) =>
                setUserForm({ ...userForm, username: e.target.value })
              }
            />
          </label>
          <label>
            Họ tên
            <input
              maxLength={200}
              value={userForm.full_name}
              onChange={(e) =>
                setUserForm({ ...userForm, full_name: e.target.value })
              }
            />
          </label>
          <label>
            Mật khẩu
            <input
              required
              type="password"
              minLength={12}
              maxLength={128}
              value={userForm.password}
              onChange={(e) =>
                setUserForm({ ...userForm, password: e.target.value })
              }
            />
          </label>
          <label>
            Vai trò
            <select
              value={userForm.role}
              onChange={(e) =>
                setUserForm({
                  ...userForm,
                  role: e.target.value as Exclude<Role, "DRIVER">,
                })
              }
            >
              {roles.map((role) => (
                <option key={role} value={role}>
                  {roleLabel[role]}
                </option>
              ))}
            </select>
          </label>
          <button className="primary-button compact" disabled={busy}>
            Tạo tài khoản
          </button>
        </form>
        <div className="management-form">
          <label>
            Tìm tài khoản
            <input
              type="search"
              value={userFilter.q}
              onChange={(event) =>
                setUserFilter({ ...userFilter, q: event.target.value, page: 1 })
              }
            />
          </label>
          <label>
            Lọc vai trò
            <select
              value={userFilter.role}
              onChange={(event) =>
                setUserFilter({
                  ...userFilter,
                  role: event.target.value,
                  page: 1,
                })
              }
            >
              <option value="">Tất cả</option>
              {Object.entries(roleLabel).map(([role, label]) => (
                <option key={role} value={role}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Trạng thái tài khoản
            <select
              value={userFilter.active}
              onChange={(event) =>
                setUserFilter({
                  ...userFilter,
                  active: event.target.value,
                  page: 1,
                })
              }
            >
              <option value="">Tất cả</option>
              <option value="true">Đang hoạt động</option>
              <option value="false">Đã khóa</option>
            </select>
          </label>
        </div>
        {userEdit && (
          <form
            className="management-form"
            onSubmit={(event) => {
              event.preventDefault();
              const fullName = userEdit.name.trim() || null;
              const changes = {
                ...(fullName !== userEdit.user.full_name
                  ? { full_name: fullName }
                  : {}),
                ...(userEdit.password
                  ? { new_password: userEdit.password }
                  : {}),
              };
              if (Object.keys(changes).length)
                void patchUser(userEdit.user, changes);
            }}
          >
            <label>
              Tên hiển thị {userEdit.user.username}
              <input
                maxLength={200}
                value={userEdit.name}
                onChange={(event) =>
                  setUserEdit({ ...userEdit, name: event.target.value })
                }
              />
            </label>
            <label>
              Mật khẩu mới
              <input
                autoComplete="new-password"
                type="password"
                minLength={12}
                maxLength={128}
                value={userEdit.password}
                onChange={(event) =>
                  setUserEdit({ ...userEdit, password: event.target.value })
                }
              />
            </label>
            <button className="primary-button compact" disabled={busy}>
              Lưu tài khoản
            </button>
            <button
              className="text-button"
              type="button"
              onClick={() => setUserEdit(null)}
            >
              Hủy sửa
            </button>
          </form>
        )}
        <div className="table-scroll">
          <table className="management-table">
            <thead>
              <tr>
                <th>Tài khoản</th>
                <th>Vai trò</th>
                <th>Kho</th>
                <th>Task mở</th>
                <th>Hoạt động</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>
                    <strong>{user.username}</strong>
                    <small className="transport-secondary">
                      {user.full_name ?? "—"}
                    </small>
                  </td>
                  <td>
                    {user.role === "DRIVER" ? (
                      roleLabel.DRIVER
                    ) : (
                      <select
                        aria-label={`Vai trò ${user.username}`}
                        disabled={busy}
                        value={user.role}
                        onChange={(e) =>
                          void patchUser(user, {
                            role: e.target.value as Exclude<Role, "DRIVER">,
                          })
                        }
                      >
                        {roles.map((role) => (
                          <option key={role} value={role}>
                            {roleLabel[role]}
                          </option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td>{user.warehouse_code ?? "—"}</td>
                  <td>{user.active_nonterminal_task_count}</td>
                  <td>
                    <button
                      type="button"
                      className="text-button"
                      disabled={busy || user.role === "DRIVER"}
                      onClick={() =>
                        void patchUser(user, { active: !user.active })
                      }
                    >
                      {user.active ? "Khóa" : "Mở khóa"}
                    </button>
                    {user.role !== "DRIVER" && (
                      <button
                        className="text-button"
                        type="button"
                        onClick={() =>
                          setUserEdit({
                            user,
                            name: user.full_name ?? "",
                            password: "",
                          })
                        }
                      >
                        Sửa
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {userPages > 1 && (
          <div className="management-toolbar">
            <button
              type="button"
              disabled={userFilter.page <= 1}
              onClick={() =>
                setUserFilter({ ...userFilter, page: userFilter.page - 1 })
              }
            >
              Trang trước
            </button>
            <span>
              Trang {userFilter.page}/{userPages}
            </span>
            <button
              type="button"
              disabled={userFilter.page >= userPages}
              onClick={() =>
                setUserFilter({ ...userFilter, page: userFilter.page + 1 })
              }
            >
              Trang sau
            </button>
          </div>
        )}
      </section>
      <section className="management-card">
        <h2>Đối tác giao hàng</h2>
        <label className="admin-reason">
          Lý do thay đổi cấu hình
          <input
            value={reason}
            maxLength={500}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
        <form
          className="management-form"
          onSubmit={(event) => void createCarrier(event)}
        >
          <label>
            Mã đối tác
            <input
              required
              pattern="[A-Za-z0-9_-]{2,30}"
              value={carrierForm.code}
              onChange={(e) =>
                setCarrierForm({ ...carrierForm, code: e.target.value })
              }
            />
          </label>
          <label>
            Tên đối tác
            <input
              required
              maxLength={200}
              value={carrierForm.name}
              onChange={(e) =>
                setCarrierForm({ ...carrierForm, name: e.target.value })
              }
            />
          </label>
          <label>
            Giới hạn lô/ngày
            <input
              type="number"
              min="1"
              max="10000"
              value={carrierForm.limit}
              onChange={(e) =>
                setCarrierForm({ ...carrierForm, limit: e.target.value })
              }
            />
          </label>
          <button className="primary-button compact" disabled={busy}>
            Tạo đối tác
          </button>
        </form>
        <div className="management-form">
          <label>
            Tìm đối tác
            <input
              type="search"
              value={carrierFilter.q}
              onChange={(event) =>
                setCarrierFilter({
                  ...carrierFilter,
                  q: event.target.value,
                  page: 1,
                })
              }
            />
          </label>
          <label>
            Hoạt động
            <select
              value={carrierFilter.active}
              onChange={(event) =>
                setCarrierFilter({
                  ...carrierFilter,
                  active: event.target.value,
                  page: 1,
                })
              }
            >
              <option value="">Tất cả</option>
              <option value="true">Đang hoạt động</option>
              <option value="false">Đã tắt</option>
            </select>
          </label>
          <label>
            Giới hạn đã cấu hình
            <select
              value={carrierFilter.capacity_configured}
              onChange={(event) =>
                setCarrierFilter({
                  ...carrierFilter,
                  capacity_configured: event.target.value,
                  page: 1,
                })
              }
            >
              <option value="">Tất cả</option>
              <option value="true">Đã đặt</option>
              <option value="false">Chưa đặt</option>
            </select>
          </label>
        </div>
        {carrierEdit && (
          <form
            className="management-form"
            onSubmit={(event) => {
              event.preventDefault();
              void patchCarrier(carrierEdit.carrier, {
                name: carrierEdit.name,
                daily_lot_limit:
                  carrierEdit.limit === "" ? null : Number(carrierEdit.limit),
              });
            }}
          >
            <label>
              Tên đối tác
              <input
                required
                maxLength={200}
                value={carrierEdit.name}
                onChange={(event) =>
                  setCarrierEdit({ ...carrierEdit, name: event.target.value })
                }
              />
            </label>
            <label>
              Giới hạn lô/ngày
              <input
                type="number"
                min="1"
                max="10000"
                value={carrierEdit.limit}
                onChange={(event) =>
                  setCarrierEdit({ ...carrierEdit, limit: event.target.value })
                }
              />
            </label>
            <button className="primary-button compact" disabled={busy}>
              Lưu đối tác
            </button>
            <button
              className="text-button"
              type="button"
              onClick={() => setCarrierEdit(null)}
            >
              Hủy sửa
            </button>
          </form>
        )}
        <div className="table-scroll">
          <table className="management-table">
            <thead>
              <tr>
                <th>Đối tác</th>
                <th>Giới hạn/ngày</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {carriers.map((carrier) => (
                <tr key={carrier.id}>
                  <td>
                    <strong>{carrier.code}</strong>
                    <small className="transport-secondary">
                      {carrier.name}
                    </small>
                  </td>
                  <td>{carrier.daily_lot_limit ?? "Chưa cấu hình"}</td>
                  <td>
                    <button
                      type="button"
                      className="text-button"
                      disabled={busy}
                      onClick={() =>
                        void patchCarrier(carrier, { active: !carrier.active })
                      }
                    >
                      {carrier.active ? "Đang hoạt động · Tắt" : "Đã tắt · Mở"}
                    </button>
                    <button
                      className="text-button"
                      type="button"
                      onClick={() =>
                        setCarrierEdit({
                          carrier,
                          name: carrier.name,
                          limit: String(carrier.daily_lot_limit ?? ""),
                        })
                      }
                    >
                      Sửa
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {carrierPages > 1 && (
          <div className="management-toolbar">
            <button
              type="button"
              disabled={carrierFilter.page <= 1}
              onClick={() =>
                setCarrierFilter({
                  ...carrierFilter,
                  page: carrierFilter.page - 1,
                })
              }
            >
              Trang trước
            </button>
            <span>
              Trang {carrierFilter.page}/{carrierPages}
            </span>
            <button
              type="button"
              disabled={carrierFilter.page >= carrierPages}
              onClick={() =>
                setCarrierFilter({
                  ...carrierFilter,
                  page: carrierFilter.page + 1,
                })
              }
            >
              Trang sau
            </button>
          </div>
        )}
      </section>
    </section>
  );
}
