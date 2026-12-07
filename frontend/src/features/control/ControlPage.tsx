import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import type { Role } from "../auth/auth-api";
import { CarrierRecovery } from "./CarrierRecovery";
import { ApiError } from "../../shared/api/client";
import {
  ALERT_SEVERITY_LABELS,
  ALERT_STATUS_LABELS,
  EmptyState,
  ENTITY_TYPE_LABELS,
  RECOMMENDATION_STATUS_LABELS,
  StatusBadge,
} from "../../shared/ui/ops-ui";
import {
  controlApi,
  type DashboardMetric,
  type EligibleReturn,
  type OperationalAlert,
  type OperationsDashboard,
  type Recommendation,
  type RecommendationType,
} from "./control-api";

const ruleLabels: Record<string, string> = {
  ORDER_ALLOCATION_SHORTAGE: "Đơn thiếu tồn để phân bổ",
  TASK_BLOCKED: "Nhiệm vụ kho bị chặn",
  TASK_OVERDUE: "Nhiệm vụ kho quá hạn",
  TRIP_DEPARTURE_OVERDUE: "Chuyến quá giờ khởi hành",
  ORDER_DELIVERY_OVERDUE: "Đơn quá hạn giao",
  DELIVERY_FAILED_OR_PARTIAL: "Giao thất bại hoặc một phần",
  TRANSPORT_DATA_MISSING: "Thiếu dữ liệu vận chuyển",
};
const recommendationLabels: Record<RecommendationType, string> = {
  ALLOCATION_REPLACEMENT: "Thay phương án phân bổ",
  TRIP_REASSIGNMENT: "Điều phối lại chuyến",
  DELIVERY_RECOVERY: "Lập phương án giao lại",
};
const metricLabels: Record<string, string> = {
  confirmed_order_count: "Số đơn đã xác nhận",
  allocation_lead_time_seconds_avg: "Thời gian phân bổ trung bình",
  warehouse_task_on_time_rate: "Tỷ lệ nhiệm vụ kho đúng hạn",
  trip_on_time_departure_rate: "Tỷ lệ chuyến khởi hành đúng giờ",
  first_attempt_full_delivery_rate: "Tỷ lệ giao đủ ngay lần đầu",
  delivery_line_fill_rate: "Tỷ lệ số lượng giao thành công",
  active_alert_age_seconds_max: "Thời gian tồn đọng cảnh báo lâu nhất",
  deadline_data_completeness_rate: "Tỷ lệ đơn có hạn giao cam kết",
};

function errorText(error: unknown, fallback: string) {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : fallback;
}
function time(value: string | null | undefined) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(value));
}
function utcInput(date: Date) {
  return date.toISOString().slice(0, 16);
}
function withSeconds(value: string) {
  return value.length === 16 ? `${value}:00` : value;
}
function asUtc(value: string) {
  return new Date(`${withSeconds(value)}Z`).toISOString();
}
function asVietnam(value: string) {
  return new Date(`${withSeconds(value)}+07:00`).toISOString();
}
function formattedNumber(value: string) {
  if (/^-?\d+$/.test(value)) return BigInt(value).toLocaleString("vi-VN");
  const numeric = Number(value);
  return Number.isFinite(numeric)
    ? numeric.toLocaleString("vi-VN", { maximumFractionDigits: 2 })
    : value;
}
function displayMetric(metric: DashboardMetric) {
  if (metric.value === null) return "Chưa đủ dữ liệu";
  if (metric.unit === "ratio")
    return `${(Number(metric.value) * 100).toLocaleString("vi-VN", { maximumFractionDigits: 2 })}%`;
  if (metric.unit === "seconds") return `${formattedNumber(metric.value)} giây`;
  return formattedNumber(metric.value);
}

function recommendationFromAlert(
  alert: OperationalAlert,
): { type: RecommendationType; target_id: string } | null {
  if (
    alert.rule_code === "ORDER_ALLOCATION_SHORTAGE" ||
    alert.rule_code === "ORDER_DELIVERY_OVERDUE"
  ) {
    return alert.entity_type === "ORDER"
      ? { type: "ALLOCATION_REPLACEMENT", target_id: alert.entity_id }
      : null;
  }
  if (
    alert.rule_code === "TASK_BLOCKED" ||
    alert.rule_code === "TASK_OVERDUE"
  ) {
    const orderId = alert.evidence.order_id;
    return typeof orderId === "string"
      ? { type: "ALLOCATION_REPLACEMENT", target_id: orderId }
      : null;
  }
  if (
    alert.rule_code === "TRIP_DEPARTURE_OVERDUE" &&
    alert.entity_type === "TRIP"
  ) {
    return { type: "TRIP_REASSIGNMENT", target_id: alert.entity_id };
  }
  if (
    alert.rule_code === "DELIVERY_FAILED_OR_PARTIAL" &&
    alert.entity_type === "ALLOCATION"
  ) {
    return { type: "DELIVERY_RECOVERY", target_id: alert.entity_id };
  }
  return null;
}

function CoordinatorControl() {
  const [alerts, setAlerts] = useState<OperationalAlert[]>([]);
  const [alertPage, setAlertPage] = useState({ page: 1, total: 0 });
  const [alertFilters, setAlertFilters] = useState({
    status: "",
    severity: "",
    rule_code: "",
    entity_type: "",
    entity_id: "",
  });
  const [alertReason, setAlertReason] = useState<Record<string, string>>({});
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [recommendationTargetSearch, setRecommendationTargetSearch] =
    useState("");
  const [selectedRecommendation, setSelectedRecommendation] =
    useState<Recommendation | null>(null);
  const [selectedCandidate, setSelectedCandidate] = useState("");
  const [decisionReason, setDecisionReason] = useState("");
  const [recommendationForm, setRecommendationForm] = useState<{
    alert_id: string;
    type: RecommendationType;
    target_id: string;
    destination_trip_id: string;
    scheduled_start_at: string;
    scheduled_end_at: string;
  }>({
    alert_id: "",
    type: "ALLOCATION_REPLACEMENT",
    target_id: "",
    destination_trip_id: "",
    scheduled_start_at: "",
    scheduled_end_at: "",
  });
  const now = useMemo(() => new Date(), []);
  const [dashboardWindow, setDashboardWindow] = useState({
    from: utcInput(new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)),
    to: utcInput(now),
  });
  const [dashboard, setDashboard] = useState<OperationsDashboard | null>(null);
  const [drillDown, setDrillDown] = useState<{
    code: string;
    numerator_ids: string[];
    denominator_ids: string[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadAlerts = useCallback(
    async (page = 1, filters = alertFilters) => {
      const result = await controlApi.listAlerts({
        ...filters,
        page,
        page_size: 20,
      });
      setAlerts(result.items);
      setAlertPage({ page: result.page, total: result.total });
    },
    [alertFilters],
  );
  const loadRecommendations = useCallback(
    async (targetId = recommendationTargetSearch) => {
      const result = await controlApi.listRecommendations({
        target_id: targetId.trim() || undefined,
        page: 1,
        page_size: 50,
      });
      setRecommendations(result.items);
      const selected = result.items[0] ?? null;
      setSelectedRecommendation(selected);
      setSelectedCandidate(selected?.candidates[0]?.id ?? "");
    },
    [recommendationTargetSearch],
  );
  const loadDashboard = useCallback(async () => {
    const result = await controlApi.dashboard(
      asUtc(dashboardWindow.from),
      asUtc(dashboardWindow.to),
    );
    setDashboard(result);
    setDrillDown(null);
  }, [dashboardWindow]);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError("");
    void Promise.all([loadAlerts(), loadRecommendations(), loadDashboard()])
      .catch(
        (err: unknown) =>
          current &&
          setError(errorText(err, "Không thể tải trung tâm điều hành.")),
      )
      .finally(() => current && setLoading(false));
    return () => {
      current = false;
    };
  }, []);

  async function evaluate() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await controlApi.evaluateAlerts();
      await loadAlerts(1);
      setNotice(
        `Đã quét cảnh báo: mở mới ${result.opened_count}, cập nhật ${result.refreshed_count}, tự động đóng ${result.auto_resolved_count}.`,
      );
    } catch (err) {
      setError(errorText(err, "Không thể đánh giá cảnh báo."));
    } finally {
      setBusy(false);
    }
  }

  async function updateAlert(
    alert: OperationalAlert,
    action: "ACKNOWLEDGE" | "RESOLVE",
  ) {
    const reason = alertReason[alert.id]?.trim();
    if (!reason) {
      setError("Hãy nhập lý do xử lý cảnh báo.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const updated = await controlApi.updateAlert(alert.id, {
        expected_version: alert.version,
        action,
        reason,
      });
      setAlerts((items) =>
        items.map((item) => (item.id === updated.id ? updated : item)),
      );
      setAlertReason((values) => ({ ...values, [alert.id]: "" }));
      setNotice("Đã cập nhật trạng thái cảnh báo.");
    } catch (err) {
      setError(errorText(err, "Không thể cập nhật cảnh báo."));
    } finally {
      setBusy(false);
    }
  }

  async function generateRecommendation(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const destination =
        recommendationForm.type === "TRIP_REASSIGNMENT" &&
        recommendationForm.destination_trip_id.trim()
          ? {
              destination_trip_id:
                recommendationForm.destination_trip_id.trim(),
            }
          : {};
      const schedule =
        recommendationForm.type === "TRIP_REASSIGNMENT" &&
        !recommendationForm.destination_trip_id.trim() &&
        recommendationForm.scheduled_start_at &&
        recommendationForm.scheduled_end_at
          ? {
              scheduled_start_at: asVietnam(
                recommendationForm.scheduled_start_at,
              ),
              scheduled_end_at: asVietnam(recommendationForm.scheduled_end_at),
            }
          : {};
      const created = await controlApi.createRecommendation({
        ...(recommendationForm.alert_id.trim()
          ? { alert_id: recommendationForm.alert_id.trim() }
          : {}),
        type: recommendationForm.type,
        target_id: recommendationForm.target_id.trim(),
        ...destination,
        ...schedule,
      });
      setRecommendations((items) => [created, ...items]);
      setSelectedRecommendation(created);
      setSelectedCandidate(created.candidates[0]?.id ?? "");
      setNotice("Đã sinh và lưu đề xuất.");
    } catch (err) {
      setError(errorText(err, "Không thể sinh đề xuất."));
    } finally {
      setBusy(false);
    }
  }

  async function decide(action: "approve" | "reject") {
    if (!selectedRecommendation || !decisionReason.trim()) {
      setError("Hãy chọn đề xuất và nhập lý do quyết định.");
      return;
    }
    if (action === "approve" && !selectedCandidate) {
      setError("Hãy chọn một phương án xếp hạng.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const updated =
        action === "approve"
          ? (
              await controlApi.approveRecommendation(
                selectedRecommendation.id,
                {
                  expected_version: selectedRecommendation.version,
                  candidate_id: selectedCandidate,
                  reason: decisionReason.trim(),
                },
              )
            ).recommendation
          : await controlApi.rejectRecommendation(selectedRecommendation.id, {
              expected_version: selectedRecommendation.version,
              reason: decisionReason.trim(),
            });
      setSelectedRecommendation(updated);
      setRecommendations((items) =>
        items.map((item) => (item.id === updated.id ? updated : item)),
      );
      setDecisionReason("");
      setNotice(
        action === "approve"
          ? "Đã phê duyệt phương án sau khi kiểm tra lại."
          : "Đã từ chối đề xuất.",
      );
    } catch (err) {
      setError(errorText(err, "Không thể ghi nhận quyết định."));
    } finally {
      setBusy(false);
    }
  }

  async function showRecords(metric: DashboardMetric) {
    setBusy(true);
    setError("");
    try {
      const records = await controlApi.dashboardRecords(
        metric.code,
        dashboard?.from ?? asUtc(dashboardWindow.from),
        dashboard?.to ?? asUtc(dashboardWindow.to),
      );
      setDrillDown(records);
    } catch (err) {
      setError(errorText(err, "Không thể tải dữ liệu đối soát."));
    } finally {
      setBusy(false);
    }
  }

  if (loading)
    return (
      <section className="ops-card" role="status">
        Đang tải trung tâm điều hành…
      </section>
    );

  return (
    <>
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

      <section className="ops-card">
        <div className="ops-card__header">
          <div>
            <h2>Cảnh báo vận hành</h2>
            <p className="ops-card__desc">
              Quét tự động tiến độ đơn hàng, nhiệm vụ kho và chuyến giao; nhận
              xử lý hoặc đóng cảnh báo không tự động sửa dữ liệu gốc.
            </p>
          </div>
          <button
            className="primary-button compact"
            disabled={busy}
            type="button"
            onClick={() => void evaluate()}
          >
            Đánh giá cảnh báo
          </button>
        </div>

        <div className="ops-grid">
          <label>
            Trạng thái cảnh báo
            <select
              aria-label="Lọc trạng thái cảnh báo"
              value={alertFilters.status}
              onChange={(event) =>
                setAlertFilters((filters) => ({
                  ...filters,
                  status: event.target.value,
                }))
              }
            >
              <option value="">Tất cả trạng thái</option>
              <option value="OPEN">Đang mở</option>
              <option value="ACKNOWLEDGED">Đã tiếp nhận</option>
              <option value="RESOLVED">Đã xử lý</option>
            </select>
          </label>
          <label>
            Mức độ ưu tiên
            <select
              aria-label="Lọc mức độ cảnh báo"
              value={alertFilters.severity}
              onChange={(event) =>
                setAlertFilters((filters) => ({
                  ...filters,
                  severity: event.target.value,
                }))
              }
            >
              <option value="">Tất cả mức độ</option>
              <option value="MEDIUM">Trung bình</option>
              <option value="HIGH">Cao</option>
              <option value="CRITICAL">Khẩn cấp</option>
            </select>
          </label>
          <label>
            Nhóm cảnh báo
            <select
              aria-label="Lọc rule cảnh báo"
              value={alertFilters.rule_code}
              onChange={(event) =>
                setAlertFilters((filters) => ({
                  ...filters,
                  rule_code: event.target.value,
                }))
              }
            >
              <option value="">Tất cả nhóm</option>
              {Object.entries(ruleLabels).map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Đối tượng liên quan
            <select
              aria-label="Lọc loại thực thể cảnh báo"
              value={alertFilters.entity_type}
              onChange={(event) =>
                setAlertFilters((filters) => ({
                  ...filters,
                  entity_type: event.target.value,
                }))
              }
            >
              <option value="">Tất cả đối tượng</option>
              <option value="WAREHOUSE_TASK">Nhiệm vụ kho</option>
              <option value="TRIP">Chuyến giao</option>
              <option value="ORDER">Đơn hàng</option>
              <option value="ALLOCATION">Lô phân bổ</option>
            </select>
          </label>
          <label>
            Mã định danh đối tượng
            <input
              aria-label="Lọc ID thực thể cảnh báo"
              placeholder="Nhập mã định danh…"
              value={alertFilters.entity_id}
              onChange={(event) =>
                setAlertFilters((filters) => ({
                  ...filters,
                  entity_id: event.target.value,
                }))
              }
            />
          </label>
          <div>
            <button
              className="secondary-button"
              type="button"
              onClick={() => void loadAlerts(1, alertFilters)}
            >
              Áp dụng bộ lọc
            </button>
          </div>
        </div>

        <div style={{ marginTop: "16px" }}>
          {alerts.length === 0 ? (
            <EmptyState
              compact
              title="Không có cảnh báo phù hợp."
              description="Hệ thống hiện không ghi nhận cảnh báo nào khớp với điều kiện lọc."
            />
          ) : (
            <div className="control-alerts">
              {alerts.map((alert) => (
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
                        {ENTITY_TYPE_LABELS[alert.entity_type] ??
                          alert.entity_type}{" "}
                        · {alert.entity_id}
                      </small>
                    </div>
                    <div className="badge-group">
                      <StatusBadge
                        status={alert.severity}
                        label={
                          ALERT_SEVERITY_LABELS[alert.severity] ??
                          alert.severity
                        }
                      />
                      <StatusBadge
                        status={alert.status}
                        label={
                          ALERT_STATUS_LABELS[alert.status] ?? alert.status
                        }
                      />
                    </div>
                  </header>
                  <p style={{ margin: "6px 0", fontSize: "12.5px" }}>
                    Phát hiện lần đầu: {time(alert.first_detected_at)} · Cập
                    nhật gần nhất: {time(alert.last_detected_at)}
                  </p>
                  <details>
                    <summary>Chi tiết dữ liệu cảnh báo</summary>
                    <pre>{JSON.stringify(alert.evidence, null, 2)}</pre>
                  </details>
                  {alert.status !== "RESOLVED" && (
                    <div
                      className="ops-card__footer"
                      style={{ marginTop: "12px" }}
                    >
                      <label style={{ flex: 1, minWidth: "220px" }}>
                        Ghi chú xử lý
                        <input
                          aria-label={`Lý do cảnh báo ${alert.id}`}
                          placeholder="Ghi rõ hướng xử lý hoặc người tiếp nhận"
                          value={alertReason[alert.id] ?? ""}
                          onChange={(event) =>
                            setAlertReason((values) => ({
                              ...values,
                              [alert.id]: event.target.value,
                            }))
                          }
                        />
                      </label>
                      <div className="ops-card__footer-end">
                        {recommendationFromAlert(alert) && (
                          <button
                            className="secondary-button"
                            type="button"
                            aria-label={`Dùng cảnh báo để đề xuất ${alert.id}`}
                            onClick={() => {
                              const seed = recommendationFromAlert(alert)!;
                              setRecommendationForm((form) => ({
                                ...form,
                                alert_id: alert.id,
                                type: seed.type,
                                target_id: seed.target_id,
                                destination_trip_id: "",
                                scheduled_start_at: "",
                                scheduled_end_at: "",
                              }));
                              setNotice(
                                "Đã điền mục tiêu đề xuất từ cảnh báo; hãy kiểm tra rồi sinh phương án.",
                              );
                            }}
                          >
                            Dùng cảnh báo để đề xuất
                          </button>
                        )}
                        {alert.status === "OPEN" && (
                          <button
                            className="secondary-button"
                            disabled={busy}
                            type="button"
                            onClick={() =>
                              void updateAlert(alert, "ACKNOWLEDGE")
                            }
                          >
                            Nhận xử lý
                          </button>
                        )}
                        <button
                          className="primary-button compact"
                          disabled={busy}
                          type="button"
                          onClick={() => void updateAlert(alert, "RESOLVE")}
                        >
                          Đóng cảnh báo
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="pagination">
          <button
            disabled={alertPage.page <= 1}
            onClick={() => void loadAlerts(alertPage.page - 1)}
          >
            Trang trước
          </button>
          <span>
            Trang {alertPage.page} · {alertPage.total} cảnh báo
          </span>
          <button
            disabled={alertPage.page * 20 >= alertPage.total}
            onClick={() => void loadAlerts(alertPage.page + 1)}
          >
            Trang sau
          </button>
        </div>
      </section>

      <section className="ops-card">
        <div className="ops-card__header">
          <div>
            <h2>Đề xuất điều phối có giải thích</h2>
            <p className="ops-card__desc">
              Sinh các phương án thay thế kho, điều chuyển chuyến hoặc giao lại
              kèm tiêu chí xếp hạng minh bạch.
            </p>
          </div>
        </div>

        <form onSubmit={generateRecommendation}>
          <div className="ops-grid">
            <label>
              Loại đề xuất
              <select
                aria-label="Loại đề xuất"
                value={recommendationForm.type}
                onChange={(event) =>
                  setRecommendationForm((form) => ({
                    ...form,
                    type: event.target.value as RecommendationType,
                    destination_trip_id: "",
                    scheduled_start_at: "",
                    scheduled_end_at: "",
                  }))
                }
              >
                {Object.entries(recommendationLabels).map(([type, label]) => (
                  <option key={type} value={type}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Mã đối tượng cần điều phối
              <input
                aria-label="ID mục tiêu đề xuất"
                required
                placeholder="Mã định danh đơn / chuyến / lô"
                value={recommendationForm.target_id}
                onChange={(event) =>
                  setRecommendationForm((form) => ({
                    ...form,
                    target_id: event.target.value,
                  }))
                }
              />
            </label>
            <label>
              Mã cảnh báo liên kết (tùy chọn)
              <input
                aria-label="ID cảnh báo cho đề xuất"
                value={recommendationForm.alert_id}
                onChange={(event) =>
                  setRecommendationForm((form) => ({
                    ...form,
                    alert_id: event.target.value,
                  }))
                }
              />
            </label>
            {recommendationForm.type === "TRIP_REASSIGNMENT" && (
              <>
                <label>
                  Mã chuyến nhận (tùy chọn)
                  <input
                    aria-label="ID chuyến nhận đề xuất"
                    value={recommendationForm.destination_trip_id}
                    onChange={(event) =>
                      setRecommendationForm((form) => ({
                        ...form,
                        destination_trip_id: event.target.value,
                        ...(event.target.value.trim()
                          ? { scheduled_start_at: "", scheduled_end_at: "" }
                          : {}),
                      }))
                    }
                  />
                </label>
                {!recommendationForm.destination_trip_id.trim() && (
                  <>
                    <label>
                      Lịch mới bắt đầu
                      <input
                        aria-label="Lịch đề xuất bắt đầu"
                        type="datetime-local"
                        step="1"
                        value={recommendationForm.scheduled_start_at}
                        onChange={(event) =>
                          setRecommendationForm((form) => ({
                            ...form,
                            scheduled_start_at: event.target.value,
                          }))
                        }
                      />
                    </label>
                    <label>
                      Lịch mới kết thúc
                      <input
                        aria-label="Lịch đề xuất kết thúc"
                        type="datetime-local"
                        step="1"
                        value={recommendationForm.scheduled_end_at}
                        onChange={(event) =>
                          setRecommendationForm((form) => ({
                            ...form,
                            scheduled_end_at: event.target.value,
                          }))
                        }
                      />
                    </label>
                  </>
                )}
              </>
            )}
          </div>
          <div className="ops-card__footer">
            <span className="ops-card__desc">
              Mỗi phương án được kiểm tra ràng buộc tải trọng và tồn kho trước
              khi xếp hạng.
            </span>
            <div className="ops-card__footer-end">
              <button
                className="primary-button compact"
                disabled={busy}
                type="submit"
              >
                Sinh đề xuất
              </button>
            </div>
          </div>
        </form>

        <div
          className="ops-grid ops-grid--2"
          style={{ marginTop: "18px", paddingTop: "16px", borderTop: "1px solid var(--line)" }}
        >
          <label>
            Tra cứu đề xuất theo mã đối tượng
            <input
              aria-label="Tra cứu đề xuất theo target ID"
              placeholder="Nhập mã đối tượng cần lọc…"
              value={recommendationTargetSearch}
              onChange={(event) =>
                setRecommendationTargetSearch(event.target.value)
              }
            />
          </label>
          <div>
            <button
              className="secondary-button"
              type="button"
              onClick={() =>
                void loadRecommendations(recommendationTargetSearch)
              }
            >
              Tra cứu đề xuất đã lưu
            </button>
          </div>
        </div>

        <div className="control-recommendation-layout">
          <div className="control-recommendation-list">
            {recommendations.map((recommendation) => (
              <button
                key={recommendation.id}
                type="button"
                aria-pressed={selectedRecommendation?.id === recommendation.id}
                className={
                  selectedRecommendation?.id === recommendation.id
                    ? "active"
                    : ""
                }
                onClick={() => {
                  setSelectedRecommendation(recommendation);
                  setSelectedCandidate(recommendation.candidates[0]?.id ?? "");
                }}
              >
                <span>{recommendationLabels[recommendation.type]}</span>
                <small>{recommendation.target_id}</small>
                <StatusBadge
                  status={recommendation.status}
                  label={
                    RECOMMENDATION_STATUS_LABELS[recommendation.status] ??
                    recommendation.status
                  }
                />
              </button>
            ))}
          </div>
          <div>
            {!selectedRecommendation ? (
              <EmptyState
                compact
                title="Chưa chọn đề xuất"
                description="Chọn một đề xuất ở cột bên trái hoặc sinh đề xuất mới để xem chi tiết xếp hạng."
              />
            ) : (
              <>
                <div className="badge-group" style={{ marginBottom: "6px" }}>
                  <h3 style={{ margin: 0 }}>
                    {recommendationLabels[selectedRecommendation.type]}
                  </h3>
                  <StatusBadge
                    status={selectedRecommendation.status}
                    label={
                      RECOMMENDATION_STATUS_LABELS[
                        selectedRecommendation.status
                      ] ?? selectedRecommendation.status
                    }
                  />
                </div>
                <p style={{ fontSize: "12.5px", color: "#64748b" }}>
                  Đối tượng: {selectedRecommendation.target_id} · Khởi tạo lúc{" "}
                  {time(selectedRecommendation.generated_at)}
                </p>
                {selectedRecommendation.status === "NO_FEASIBLE_OPTION" && (
                  <ul>
                    {selectedRecommendation.no_feasible_reasons.map(
                      (reason, index) => (
                        <li key={`${reason.code}-${index}`}>
                          {reason.code}
                          {reason.entity_id ? ` · ${reason.entity_id}` : ""}
                        </li>
                      ),
                    )}
                  </ul>
                )}
                {selectedRecommendation.candidates.map((candidate) => (
                  <label key={candidate.id} className="control-candidate">
                    <input
                      type="radio"
                      name="candidate"
                      aria-label={`Chọn phương án hạng ${candidate.rank}`}
                      checked={selectedCandidate === candidate.id}
                      onChange={() => setSelectedCandidate(candidate.id)}
                    />
                    <span>
                      <strong>Hạng {candidate.rank}</strong>
                      <small>
                        Mã đối chiếu phương án: {candidate.canonical_signature}
                      </small>
                      {typeof candidate.proposed_changes.destination_trip_id ===
                        "string" && (
                        <p style={{ margin: "4px 0" }}>
                          <b>Chuyến nhận:</b>{" "}
                          {candidate.proposed_changes.destination_trip_id}
                        </p>
                      )}
                      <div>
                        <b>Điều kiện bắt buộc đã đạt</b>
                        <ul>
                          {candidate.hard_constraints.map((constraint) => (
                            <li key={constraint.code}>
                              <code className="code-tag">
                                {constraint.code}
                              </code>
                              : {constraint.detail}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <b>Tiêu chí xếp hạng</b>
                        <dl className="control-rank-components">
                          {Object.entries(candidate.rank_components).map(
                            ([key, value]) => (
                              <React.Fragment key={key}>
                                <dt>{key}</dt>
                                <dd>{String(value)}</dd>
                              </React.Fragment>
                            ),
                          )}
                        </dl>
                      </div>
                      <details>
                        <summary>Chi tiết thay đổi dự kiến</summary>
                        <pre>
                          {JSON.stringify(candidate.proposed_changes, null, 2)}
                        </pre>
                      </details>
                    </span>
                  </label>
                ))}
                {(selectedRecommendation.status === "READY" ||
                  selectedRecommendation.status === "NO_FEASIBLE_OPTION") && (
                  <div className="ops-card__footer">
                    <label style={{ flex: 1, minWidth: "220px" }}>
                      Lý do quyết định
                      <input
                        aria-label="Lý do quyết định đề xuất"
                        placeholder="Ghi rõ lý do phê duyệt hoặc từ chối phương án"
                        value={decisionReason}
                        onChange={(event) =>
                          setDecisionReason(event.target.value)
                        }
                      />
                    </label>
                    <div className="ops-card__footer-end">
                      <button
                        className="danger-button"
                        disabled={busy}
                        type="button"
                        onClick={() => void decide("reject")}
                      >
                        Từ chối đề xuất
                      </button>
                      {selectedRecommendation.status === "READY" && (
                        <button
                          className="primary-button compact"
                          disabled={busy}
                          type="button"
                          onClick={() => void decide("approve")}
                        >
                          Phê duyệt phương án
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      <section className="ops-card">
        <div className="ops-card__header">
          <div>
            <h2>Chỉ số vận hành & đối soát nguồn</h2>
            <p className="ops-card__desc">
              Theo dõi hiệu suất xử lý đơn, xuất kho, giao hàng và truy vết trực
              tiếp về danh sách bản ghi gốc.
            </p>
          </div>
        </div>

        <div className="ops-grid">
          <label>
            Từ thời điểm (UTC)
            <input
              aria-label="Dashboard từ UTC"
              type="datetime-local"
              value={dashboardWindow.from}
              onChange={(event) =>
                setDashboardWindow((window) => ({
                  ...window,
                  from: event.target.value,
                }))
              }
            />
          </label>
          <label>
            Đến thời điểm (UTC)
            <input
              aria-label="Dashboard đến UTC"
              type="datetime-local"
              value={dashboardWindow.to}
              onChange={(event) =>
                setDashboardWindow((window) => ({
                  ...window,
                  to: event.target.value,
                }))
              }
            />
          </label>
          <div>
            <button
              className="primary-button compact"
              disabled={busy}
              type="button"
              onClick={() => void loadDashboard()}
            >
              Tải dashboard
            </button>
          </div>
        </div>

        {dashboard && (
          <>
            <p className="field-hint" style={{ marginTop: "12px" }}>
              Khung đối soát UTC [{dashboard.from}, {dashboard.to}) · Tổng hợp
              lúc {time(dashboard.generated_at)}
            </p>
            <div className="control-metrics">
              {dashboard.metrics.map((metric) => (
                <article key={metric.code}>
                  <small>{metricLabels[metric.code] ?? metric.code}</small>
                  <strong>{displayMetric(metric)}</strong>
                  <span>
                    Tỷ số: {metric.numerator} / {metric.denominator}
                  </span>
                  <button
                    className="text-button"
                    type="button"
                    onClick={() => void showRecords(metric)}
                  >
                    Đối soát nguồn
                  </button>
                </article>
              ))}
            </div>
          </>
        )}
        {drillDown && (
          <div className="movement-list">
            <strong>{metricLabels[drillDown.code] ?? drillDown.code}</strong>
            <p>Tử số: {drillDown.numerator_ids.join(", ") || "Không có"}</p>
            <p>Mẫu số: {drillDown.denominator_ids.join(", ") || "Không có"}</p>
          </div>
        )}
      </section>
    </>
  );
}

function WarehouseReturns({ carrierMode = false }: { carrierMode?: boolean }) {
  const [eligible, setEligible] = useState<EligibleReturn[]>([]);
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [notEligible, setNotEligible] = useState<Record<string, string>>({});
  const [missing, setMissing] = useState<Record<string, string>>({});
  const [evidence, setEvidence] = useState<Record<string, string>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [keys, setKeys] = useState<
    Record<string, { key: string; signature: string }>
  >({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const load = useCallback(async () => {
    const result = await controlApi.eligibleReturns();
    setEligible(result.items);
  }, []);
  useEffect(() => {
    void load()
      .catch((err: unknown) =>
        setError(errorText(err, "Không thể tải danh sách hàng chờ nhận trả.")),
      )
      .finally(() => setLoading(false));
  }, [load]);

  async function confirm(item: EligibleReturn) {
    if (carrierMode) {
      const conditionReason = reasons[item.allocation_id]?.trim();
      const hasException = item.lines.some(
        (line) =>
          Number(notEligible[line.allocation_item_id] ?? 0) > 0 ||
          Number(missing[line.allocation_item_id] ?? 0) > 0,
      );
      if (hasException && !conditionReason) {
        setError("Hãy nhập lý do cho hàng không đủ điều kiện hoặc thiếu/mất.");
        return;
      }
      if (
        item.pre_handover_recall &&
        item.lines.some(
          (line) =>
            (Number(notEligible[line.allocation_item_id] ?? 0) > 0 ||
              Number(missing[line.allocation_item_id] ?? 0) > 0) &&
            !evidence[line.allocation_item_id]?.trim(),
        )
      ) {
        setError(
          "Hãy nhập chứng cứ cho từng dòng không đủ điều kiện hoặc thiếu/mất.",
        );
        return;
      }
      const lines = item.lines
        .map((line) => ({
          allocation_item_id: line.allocation_item_id,
          eligible_quantity: Number(quantities[line.allocation_item_id] ?? 0),
          not_eligible_quantity: Number(
            notEligible[line.allocation_item_id] ?? 0,
          ),
          ...(item.pre_handover_recall
            ? {
                missing_quantity: Number(missing[line.allocation_item_id] ?? 0),
              }
            : {}),
          ...(Number(notEligible[line.allocation_item_id] ?? 0) > 0 ||
          Number(missing[line.allocation_item_id] ?? 0) > 0
            ? { condition_reason: conditionReason }
            : {}),
          ...(item.pre_handover_recall &&
          evidence[line.allocation_item_id]?.trim()
            ? { evidence: evidence[line.allocation_item_id].trim() }
            : {}),
        }))
        .filter(
          (line) =>
            line.eligible_quantity +
              line.not_eligible_quantity +
              ("missing_quantity" in line ? (line.missing_quantity ?? 0) : 0) >
            0,
        );
      if (lines.length === 0) {
        setError("Hãy nhập số lượng thực nhận hoặc thiếu/mất hợp lệ.");
        return;
      }
      if (!item.pre_handover_recall && !item.delivery_attempt_id) {
        setError("Không tìm thấy lượt giao cần nhận trả.");
        return;
      }
      const payload = item.pre_handover_recall
        ? {
            recall_allocation_id: item.allocation_id,
            lines: lines.map((line) => ({
              ...line,
              missing_quantity:
                "missing_quantity" in line ? (line.missing_quantity ?? 0) : 0,
            })),
          }
        : {
            delivery_attempt_id: item.delivery_attempt_id as string,
            lines: lines.map(
              ({
                allocation_item_id,
                eligible_quantity,
                not_eligible_quantity,
                condition_reason,
              }) => ({
                allocation_item_id,
                eligible_quantity,
                not_eligible_quantity,
                ...(condition_reason ? { condition_reason } : {}),
              }),
            ),
          };
      const signature = JSON.stringify(payload);
      const previous = keys[item.allocation_id];
      const idempotencyKey =
        previous?.signature === signature
          ? previous.key
          : globalThis.crypto.randomUUID();
      setKeys((values) => ({
        ...values,
        [item.allocation_id]: { key: idempotencyKey, signature },
      }));
      setBusy(true);
      setError("");
      setNotice("");
      try {
        const receipt = await controlApi.confirmCarrierReturn(
          idempotencyKey,
          payload,
        );
        const clearLines = (values: Record<string, string>) => {
          const next = { ...values };
          for (const line of item.lines) delete next[line.allocation_item_id];
          return next;
        };
        setQuantities(clearLines);
        setNotEligible(clearLines);
        setMissing(clearLines);
        setEvidence(clearLines);
        setReasons((values) => ({ ...values, [item.allocation_id]: "" }));
        setKeys((values) => {
          const next = { ...values };
          delete next[item.allocation_id];
          return next;
        });
        setNotice(
          `Đã xác nhận phiếu trả ${receipt.id}; chỉ hàng đủ điều kiện được cộng lại tồn kho.`,
        );
        await load();
      } catch (err) {
        setError(errorText(err, "Không thể xác nhận hàng trả."));
      } finally {
        setBusy(false);
      }
      return;
    }
    const lines = item.lines
      .map((line) => ({
        allocation_item_id: line.allocation_item_id,
        quantity: Number(quantities[line.allocation_item_id] ?? 0),
      }))
      .filter((line) => Number.isInteger(line.quantity) && line.quantity > 0);
    if (
      lines.length === 0 ||
      lines.some(
        (line) =>
          line.quantity >
          (item.lines.find(
            (source) => source.allocation_item_id === line.allocation_item_id,
          )?.returnable_quantity ?? 0),
      )
    ) {
      setError("Hãy nhập số lượng trả hợp lệ, không vượt số có thể nhận.");
      return;
    }
    const payload = {
      allocation_id: item.allocation_id,
      lines,
      reason:
        reasons[item.allocation_id]?.trim() ||
        "Hàng giao chưa thành công đã về kho",
    };
    const signature = JSON.stringify(payload);
    const previous = keys[item.allocation_id];
    const key =
      previous?.signature === signature
        ? previous.key
        : globalThis.crypto.randomUUID();
    setKeys((values) => ({
      ...values,
      [item.allocation_id]: { key, signature },
    }));
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const receipt = await controlApi.confirmReturn(key, payload);
      setKeys((values) => {
        const next = { ...values };
        delete next[item.allocation_id];
        return next;
      });
      setNotice(`Đã xác nhận phiếu trả ${receipt.id}.`);
      await load();
    } catch (err) {
      setError(errorText(err, "Không thể xác nhận hàng trả."));
    } finally {
      setBusy(false);
    }
  }

  if (loading)
    return (
      <section className="ops-card" role="status">
        Đang tải danh sách hàng hoàn về kho…
      </section>
    );

  return (
    <div className="management-page">
      <div className="content-head">
        <div>
          <span className="eyebrow">
            <span className="dot" /> KIỂM NHẬN HÀNG HOÀN & THU HỒI
          </span>
          <h1>Xác nhận hàng thực tế về kho</h1>
          <p>
            Kiểm đếm thực tế từng mặt hàng quay về kho; chỉ số lượng đạt chuẩn
            mới được cộng lại vào tồn kho khả dụng.
          </p>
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
      <section className="ops-card">
        <div className="ops-card__header">
          <div>
            <h2>Lô hàng chờ kiểm nhận về kho</h2>
            <p className="ops-card__desc">
              Ghi nhận số lượng đủ điều kiện nhập lại tồn, hàng hư hỏng không
              đạt hoặc thất lạc kèm chứng cứ.
            </p>
          </div>
          <StatusBadge tone="info" label={`${eligible.length} lô chờ nhận`} />
        </div>

        {eligible.length === 0 ? (
          <EmptyState
            title="Không có hàng chờ xác nhận trả"
            description="Tất cả các lô hàng hoàn hoặc thu hồi tại kho của bạn đã được đối soát xong."
          />
        ) : (
          eligible.map((item) => (
            <article key={item.allocation_id} className="control-return">
              <header>
                <strong>
                  Đơn {item.order_code} ·{" "}
                  {carrierMode
                    ? (item.tracking_code ?? "Chưa cấp mã vận đơn")
                    : item.trip_code}
                </strong>
                <div className="badge-group">
                  <StatusBadge
                    tone="info"
                    label={`Kho ${item.warehouse_code}`}
                  />
                  {item.pre_handover_recall && (
                    <StatusBadge
                      tone="warning"
                      label="THU HỒI TRƯỚC BÀN GIAO"
                    />
                  )}
                </div>
              </header>
              <div className="table-scroll">
                <table className="management-table">
                  <thead>
                    <tr>
                      <th scope="col">Sản phẩm</th>
                      <th scope="col" className="num-col">
                        Đã xuất
                      </th>
                      <th scope="col" className="num-col">
                        Đã giao
                      </th>
                      <th scope="col" className="num-col">
                        Đã trả
                      </th>
                      <th scope="col" className="num-col">
                        Chờ đối soát
                      </th>
                      <th scope="col">Thực nhận đạt chuẩn</th>
                      {carrierMode && <th scope="col">Không đủ điều kiện</th>}
                      {item.pre_handover_recall && (
                        <th scope="col">Thiếu/mất</th>
                      )}
                      {item.pre_handover_recall && (
                        <th scope="col">Chứng cứ ngoại lệ</th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {item.lines.map((line) => (
                      <tr key={line.allocation_item_id}>
                        <td>
                          <strong>{line.product_code}</strong> ·{" "}
                          {line.product_name}
                        </td>
                        <td className="num-col">{line.issued_quantity}</td>
                        <td className="num-col">{line.delivered_quantity}</td>
                        <td className="num-col">{line.returned_quantity}</td>
                        <td className="num-col">
                          <strong>
                            {line.outstanding_quantity ??
                              line.returnable_quantity}
                          </strong>
                        </td>
                        <td>
                          <input
                            aria-label={`Số lượng trả ${line.product_code}`}
                            type="number"
                            min="0"
                            max={line.returnable_quantity}
                            value={quantities[line.allocation_item_id] ?? "0"}
                            onChange={(event) =>
                              setQuantities((values) => ({
                                ...values,
                                [line.allocation_item_id]: event.target.value,
                              }))
                            }
                          />
                        </td>
                        {carrierMode && (
                          <td>
                            <input
                              aria-label={`Số lượng không đủ điều kiện ${line.product_code}`}
                              type="number"
                              min="0"
                              max={
                                line.outstanding_quantity ??
                                line.returnable_quantity
                              }
                              value={
                                notEligible[line.allocation_item_id] ?? "0"
                              }
                              onChange={(event) =>
                                setNotEligible((values) => ({
                                  ...values,
                                  [line.allocation_item_id]: event.target.value,
                                }))
                              }
                            />
                          </td>
                        )}
                        {item.pre_handover_recall && (
                          <td>
                            <input
                              aria-label={`Số lượng thiếu mất ${line.product_code}`}
                              type="number"
                              min="0"
                              max={
                                line.outstanding_quantity ??
                                line.returnable_quantity
                              }
                              value={missing[line.allocation_item_id] ?? "0"}
                              onChange={(event) =>
                                setMissing((values) => ({
                                  ...values,
                                  [line.allocation_item_id]: event.target.value,
                                }))
                              }
                            />
                          </td>
                        )}
                        {item.pre_handover_recall && (
                          <td>
                            <input
                              aria-label={`Chứng cứ thu hồi ${line.product_code}`}
                              placeholder="Số biên bản kiểm kê"
                              value={evidence[line.allocation_item_id] ?? ""}
                              onChange={(event) =>
                                setEvidence((values) => ({
                                  ...values,
                                  [line.allocation_item_id]: event.target.value,
                                }))
                              }
                            />
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="ops-card__footer">
                <label style={{ flex: 1, minWidth: "240px" }}>
                  {item.pre_handover_recall
                    ? "Ghi chú tình trạng / ngoại lệ"
                    : "Ghi chú nhận hoàn"}
                  <input
                    aria-label={`Lý do nhận trả ${item.order_code}`}
                    placeholder="Ghi nhận tình trạng kiện hàng khi về kho"
                    value={reasons[item.allocation_id] ?? ""}
                    onChange={(event) =>
                      setReasons((values) => ({
                        ...values,
                        [item.allocation_id]: event.target.value,
                      }))
                    }
                  />
                </label>
                <div className="ops-card__footer-end">
                  <button
                    className="primary-button compact"
                    disabled={busy}
                    type="button"
                    onClick={() => void confirm(item)}
                  >
                    {item.pre_handover_recall
                      ? "Xác nhận thu hồi"
                      : "Xác nhận hàng trả"}{" "}
                    {item.order_code}
                  </button>
                </div>
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  );
}

export function ControlPage({
  role,
  carrierMode = false,
}: {
  role: Role;
  carrierMode?: boolean;
}) {
  if (role === "WAREHOUSE_STAFF")
    return <WarehouseReturns carrierMode={carrierMode} />;
  if (role !== "COORDINATOR")
    return (
      <section className="connection-box">
        <span className="eyebrow">GIỚI HẠN PHÂN QUYỀN</span>
        <h1>Bạn không có quyền truy cập</h1>
        <p>
          Trung tâm điều hành chỉ dành cho điều phối viên và nhân sự kho đúng
          phạm vi phụ trách.
        </p>
      </section>
    );
  if (carrierMode) return <CarrierRecovery />;
  return (
    <section className="management-page" aria-labelledby="control-title">
      <div className="content-head">
        <div>
          <span className="eyebrow">
            <span className="dot" /> GIÁM SÁT & ĐIỀU HÀNH VẬN HÀNH
          </span>
          <h1 id="control-title">Trung tâm điều hành</h1>
          <p>
            Giám sát cảnh báo theo thời gian thực, phê duyệt phương án điều phối
            thay thế và đối soát chỉ số vận hành.
          </p>
        </div>
      </div>
      <CoordinatorControl />
    </section>
  );
}
