import React, { useCallback, useEffect, useState } from "react";
import { ApiError } from "../../shared/api/client";
import { controlApi, type UserNotification } from "./control-api";

const ruleLabels: Record<string, string> = {
  ORDER_ALLOCATION_SHORTAGE: "Đơn thiếu tồn để phân bổ",
  TASK_BLOCKED: "Nhiệm vụ kho bị chặn",
  TASK_OVERDUE: "Nhiệm vụ kho quá hạn",
  TRIP_DEPARTURE_OVERDUE: "Chuyến quá giờ khởi hành",
  ORDER_DELIVERY_OVERDUE: "Đơn quá hạn giao",
  DELIVERY_FAILED_OR_PARTIAL: "Giao thất bại hoặc một phần",
  TRANSPORT_DATA_MISSING: "Thiếu dữ liệu vận chuyển",
};

function errorText(error: unknown) {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error
    ? error.message
    : "Không thể tải thông báo.";
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(value));
}

export function NotificationsPage({
  navigate,
}: {
  navigate: (path: string) => void;
}) {
  const [items, setItems] = useState<UserNotification[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (targetPage: number, quiet = false) => {
    if (!quiet) setLoading(true);
    setError("");
    try {
      const result = await controlApi.listNotifications(targetPage);
      setItems(result.items);
      setPage(result.page);
      setTotal(result.total);
      setUnreadCount(result.unread_count);
    } catch (err) {
      setError(errorText(err));
    } finally {
      if (!quiet) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(page);
    const timer = window.setInterval(() => void load(page, true), 30_000);
    return () => window.clearInterval(timer);
  }, [load, page]);

  async function markRead(notification: UserNotification): Promise<boolean> {
    if (notification.read_at) return true;
    setBusy(true);
    setError("");
    try {
      await controlApi.markNotificationRead(notification.id);
      await load(page, true);
      return true;
    } catch (err) {
      setError(errorText(err));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function markAllRead() {
    setBusy(true);
    setError("");
    try {
      await controlApi.markAllNotificationsRead();
      await load(page, true);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function openAlert(notification: UserNotification) {
    if (await markRead(notification)) navigate("/control");
  }

  return (
    <>
      <div className="content-head">
        <div>
          <div className="eyebrow">
            <span className="dot" /> TRUNG TÂM ĐIỀU HÀNH
          </div>
          <h1>Thông báo</h1>
          <p>
            Cảnh báo vận hành mới được gửi tới các điều phối viên đang hoạt
            động.
          </p>
        </div>
        <span className="role-pill" aria-live="polite">
          Chưa đọc: {unreadCount}
        </span>
      </div>

      <section className="ops-card notification-center">
        <div className="section-heading">
          <div>
            <h2>Cảnh báo mới</h2>
            <p>Trạng thái đã đọc được lưu riêng cho tài khoản của bạn.</p>
          </div>
          <button
            type="button"
            className="secondary-button"
            disabled={busy || unreadCount === 0}
            onClick={() => void markAllRead()}
          >
            Đánh dấu tất cả đã đọc
          </button>
        </div>

        {error && (
          <div className="form-error" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <div className="empty-state" role="status">
            Đang tải thông báo…
          </div>
        ) : items.length === 0 ? (
          <div className="empty-state">Chưa có thông báo.</div>
        ) : (
          <div className="notification-list">
            {items.map((notification) => {
              const { alert } = notification;
              return (
                <article
                  key={notification.id}
                  className={`notification-item${notification.read_at ? "" : " notification-item--unread"}`}
                >
                  <div className="notification-item__content">
                    <strong>
                      {ruleLabels[alert.rule_code] ?? alert.rule_code}
                    </strong>
                    <p>
                      {alert.severity} · {alert.status} · {alert.entity_type} ·{" "}
                      {alert.entity_id}
                    </p>
                    <small>{formatTime(notification.created_at)}</small>
                  </div>
                  <div className="notification-item__actions">
                    {!notification.read_at && (
                      <button
                        type="button"
                        className="secondary-button compact"
                        disabled={busy}
                        onClick={() => void markRead(notification)}
                      >
                        Đánh dấu đã đọc
                      </button>
                    )}
                    <button
                      type="button"
                      className="primary-button compact"
                      disabled={busy}
                      onClick={() => void openAlert(notification)}
                    >
                      Xem cảnh báo
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {total > 20 && (
          <div className="pagination">
            <button
              type="button"
              className="secondary-button"
              disabled={page <= 1 || loading}
              onClick={() => setPage(page - 1)}
            >
              Trang trước
            </button>
            <span>
              Trang {page} · {total} thông báo
            </span>
            <button
              type="button"
              className="secondary-button"
              disabled={page * 20 >= total || loading}
              onClick={() => setPage(page + 1)}
            >
              Trang sau
            </button>
          </div>
        )}
      </section>
    </>
  );
}
