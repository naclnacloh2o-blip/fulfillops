import React, { useEffect, useState } from "react";
import { ApiError } from "../../shared/api/client";
import { controlApi, type OperationalAlert } from "./control-api";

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
  return error instanceof Error ? error.message : "Không thể tải cảnh báo.";
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(value));
}

export function NotificationsPage() {
  const [items, setItems] = useState<OperationalAlert[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState("OPEN");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let nextRequest = 0;
    let lastApplied = 0;

    // Only a newer result for this filter and page can supersede a slow response.
    async function load() {
      const request = ++nextRequest;
      try {
        const result = await controlApi.listAlerts({
          status,
          page,
          page_size: 20,
        });
        if (!active || request < lastApplied) return;
        setError("");
        setItems(result.items);
        setPage(result.page);
        setTotal(result.total);
      } catch (err) {
        if (!active || request < lastApplied) return;
        setError(errorText(err));
      }
      lastApplied = request;
      setLoading(false);
    }

    setItems([]);
    setTotal(0);
    setError("");
    setLoading(true);
    void load();
    const timer = window.setInterval(() => void load(), 30_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [status, page]);

  function changeStatus(value: string) {
    setStatus(value);
    setPage(1);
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
            Danh sách cảnh báo vận hành hiện có, tự làm mới mỗi 30 giây.
          </p>
        </div>
        <span className="role-pill" aria-live="polite">
          {total} cảnh báo
        </span>
      </div>

      <section className="ops-card alert-inbox">
        <div className="section-heading">
          <div>
            <h2>Cảnh báo vận hành</h2>
            <p>
              Dùng chung trạng thái cảnh báo hiện có; không lưu trạng thái đã
              đọc riêng cho từng tài khoản.
            </p>
          </div>
          <label>
            Trạng thái
            <select
              aria-label="Lọc trạng thái cảnh báo"
              value={status}
              onChange={(event) => changeStatus(event.target.value)}
            >
              <option value="OPEN">Đang mở</option>
              <option value="ACKNOWLEDGED">Đang xử lý</option>
              <option value="RESOLVED">Đã xử lý</option>
              <option value="">Tất cả</option>
            </select>
          </label>
        </div>

        {error && (
          <div className="form-error" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <div className="empty-state" role="status">
            Đang tải cảnh báo…
          </div>
        ) : items.length === 0 ? (
          !error && <div className="empty-state">Không có cảnh báo phù hợp.</div>
        ) : (
          <div className="alert-inbox__list">
            {items.map((alert) => (
              <article
                key={alert.id}
                className={`control-alert severity-${alert.severity.toLowerCase()}`}
              >
                <header>
                  <div>
                    <strong>
                      {ruleLabels[alert.rule_code] ?? alert.rule_code}
                    </strong>
                    <small>
                      {alert.severity} · {alert.status} · {alert.entity_type} ·{" "}
                      {alert.entity_id}
                    </small>
                  </div>
                  <small>
                    Cập nhật: {formatTime(alert.last_detected_at)}
                  </small>
                </header>
                <pre>{JSON.stringify(alert.evidence, null, 2)}</pre>
              </article>
            ))}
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
              Trang {page} · {total} cảnh báo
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
