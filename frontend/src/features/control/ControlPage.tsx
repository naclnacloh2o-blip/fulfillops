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
  active_alert_age_seconds_max: "Tuổi cảnh báo đang mở lớn nhất",
  deadline_data_completeness_rate: "Tỷ lệ đơn có hạn giao",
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
  }, []); // initial snapshot only; explicit controls refresh later

  async function evaluate() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await controlApi.evaluateAlerts();
      await loadAlerts(1);
      setNotice(
        `Đã đánh giá: mở ${result.opened_count}, làm mới ${result.refreshed_count}, tự đóng ${result.auto_resolved_count}.`,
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
      setNotice("Đã cập nhật cảnh báo.");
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
      <section className="management-card" role="status">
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

      <section className="management-card">
        <div className="control-heading">
          <div>
            <h2>Cảnh báo vận hành</h2>
            <p>
              Evaluator đọc workflow nguồn; acknowledge/resolve không tự sửa
              nghiệp vụ.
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
        <div className="management-toolbar">
          <label>
            Trạng thái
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
              <option value="">Tất cả</option>
              <option value="OPEN">OPEN</option>
              <option value="ACKNOWLEDGED">ACKNOWLEDGED</option>
              <option value="RESOLVED">RESOLVED</option>
            </select>
          </label>
          <label>
            Mức độ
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
              <option value="">Tất cả</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="HIGH">HIGH</option>
              <option value="CRITICAL">CRITICAL</option>
            </select>
          </label>
          <label>
            Rule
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
              <option value="">Tất cả</option>
              {Object.entries(ruleLabels).map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Loại thực thể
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
              <option value="">Tất cả</option>
              <option value="WAREHOUSE_TASK">WAREHOUSE_TASK</option>
              <option value="TRIP">TRIP</option>
              <option value="ORDER">ORDER</option>
              <option value="ALLOCATION">ALLOCATION</option>
            </select>
          </label>
          <label>
            ID thực thể
            <input
              aria-label="Lọc ID thực thể cảnh báo"
              value={alertFilters.entity_id}
              onChange={(event) =>
                setAlertFilters((filters) => ({
                  ...filters,
                  entity_id: event.target.value,
                }))
              }
            />
          </label>
          <button
            className="text-button"
            type="button"
            onClick={() => void loadAlerts(1, alertFilters)}
          >
            Áp dụng bộ lọc
          </button>
        </div>
        {alerts.length === 0 ? (
          <p>Không có cảnh báo phù hợp.</p>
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
                      {alert.entity_type} · {alert.entity_id}
                    </small>
                  </div>
                  <span className="role-pill">
                    {alert.severity} · {alert.status}
                  </span>
                </header>
                <p>
                  Phát hiện: {time(alert.first_detected_at)} · cập nhật:{" "}
                  {time(alert.last_detected_at)}
                </p>
                <details>
                  <summary>Bằng chứng</summary>
                  <pre>{JSON.stringify(alert.evidence, null, 2)}</pre>
                </details>
                {alert.status !== "RESOLVED" && (
                  <div className="management-form">
                    <label>
                      Lý do xử lý
                      <input
                        aria-label={`Lý do cảnh báo ${alert.id}`}
                        value={alertReason[alert.id] ?? ""}
                        onChange={(event) =>
                          setAlertReason((values) => ({
                            ...values,
                            [alert.id]: event.target.value,
                          }))
                        }
                      />
                    </label>
                    {alert.status === "OPEN" && (
                      <button
                        className="text-button"
                        disabled={busy}
                        type="button"
                        onClick={() => void updateAlert(alert, "ACKNOWLEDGE")}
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
                    {recommendationFromAlert(alert) && (
                      <button
                        className="text-button"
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
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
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

      <section className="management-card">
        <h2>Đề xuất điều phối có giải thích</h2>
        <form className="management-form" onSubmit={generateRecommendation}>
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
            ID mục tiêu
            <input
              aria-label="ID mục tiêu đề xuất"
              required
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
            ID cảnh báo (tùy chọn)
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
                ID chuyến nhận (tùy chọn)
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
          <button
            className="primary-button compact"
            disabled={busy}
            type="submit"
          >
            Sinh đề xuất
          </button>
        </form>
        <div className="management-toolbar">
          <label>
            Tra cứu theo target ID
            <input
              aria-label="Tra cứu đề xuất theo target ID"
              value={recommendationTargetSearch}
              onChange={(event) =>
                setRecommendationTargetSearch(event.target.value)
              }
            />
          </label>
          <button
            className="text-button"
            type="button"
            onClick={() => void loadRecommendations(recommendationTargetSearch)}
          >
            Tra cứu đề xuất đã lưu
          </button>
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
                {recommendationLabels[recommendation.type]}
                <small>
                  {recommendation.target_id} · {recommendation.status}
                </small>
              </button>
            ))}
          </div>
          <div>
            {!selectedRecommendation ? (
              <p>Chưa có đề xuất được chọn.</p>
            ) : (
              <>
                <h3>
                  {recommendationLabels[selectedRecommendation.type]} ·{" "}
                  {selectedRecommendation.status}
                </h3>
                <p>
                  Target: {selectedRecommendation.target_id} · sinh lúc{" "}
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
                        Chữ ký ổn định: {candidate.canonical_signature}
                      </small>
                      {typeof candidate.proposed_changes.destination_trip_id ===
                        "string" && (
                        <p>
                          <b>Chuyến nhận:</b>{" "}
                          {candidate.proposed_changes.destination_trip_id}
                        </p>
                      )}
                      <div>
                        <b>Điều kiện bắt buộc đã đạt</b>
                        <ul>
                          {candidate.hard_constraints.map((constraint) => (
                            <li key={constraint.code}>
                              <code>{constraint.code}</code>:{" "}
                              {constraint.detail}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <b>Thành phần xếp hạng</b>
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
                        <summary>Thay đổi đề xuất</summary>
                        <pre>
                          {JSON.stringify(candidate.proposed_changes, null, 2)}
                        </pre>
                      </details>
                    </span>
                  </label>
                ))}
                {(selectedRecommendation.status === "READY" ||
                  selectedRecommendation.status === "NO_FEASIBLE_OPTION") && (
                  <div className="management-form">
                    <label>
                      Lý do quyết định
                      <input
                        aria-label="Lý do quyết định đề xuất"
                        value={decisionReason}
                        onChange={(event) =>
                          setDecisionReason(event.target.value)
                        }
                      />
                    </label>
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
                    <button
                      className="text-button danger"
                      disabled={busy}
                      type="button"
                      onClick={() => void decide("reject")}
                    >
                      Từ chối đề xuất
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      <section className="management-card">
        <h2>Dashboard vận hành có thể đối soát</h2>
        <div className="management-toolbar">
          <label>
            Từ (UTC)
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
            Đến (UTC)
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
          <button
            className="primary-button compact"
            disabled={busy}
            type="button"
            onClick={() => void loadDashboard()}
          >
            Tải dashboard
          </button>
        </div>
        {dashboard && (
          <>
            <p className="field-hint">
              Cửa sổ UTC [{dashboard.from}, {dashboard.to}) · sinh{" "}
              {time(dashboard.generated_at)}
            </p>
            <div className="control-metrics">
              {dashboard.metrics.map((metric) => (
                <article key={metric.code}>
                  <small>{metricLabels[metric.code] ?? metric.code}</small>
                  <strong>{displayMetric(metric)}</strong>
                  <span>
                    {metric.numerator} / {metric.denominator}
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
        setError(errorText(err, "Không thể tải hàng chờ nhận trả.")),
      )
      .finally(() => setLoading(false));
  }, [load]);

  async function confirm(item: EligibleReturn) {
    if (carrierMode) {
      const conditionReason = reasons[item.allocation_id]?.trim();
      const hasException = item.lines.some((line) =>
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
        setError("Hãy nhập chứng cứ cho từng dòng không đủ điều kiện hoặc thiếu/mất.");
        return;
      }
      const lines = item.lines.map((line) => ({
        allocation_item_id: line.allocation_item_id,
        eligible_quantity: Number(quantities[line.allocation_item_id] ?? 0),
        not_eligible_quantity: Number(notEligible[line.allocation_item_id] ?? 0),
        ...(item.pre_handover_recall
          ? { missing_quantity: Number(missing[line.allocation_item_id] ?? 0) }
          : {}),
        ...(Number(notEligible[line.allocation_item_id] ?? 0) > 0 ||
        Number(missing[line.allocation_item_id] ?? 0) > 0
          ? { condition_reason: conditionReason }
          : {}),
        ...(item.pre_handover_recall && evidence[line.allocation_item_id]?.trim()
          ? { evidence: evidence[line.allocation_item_id].trim() }
          : {}),
      })).filter((line) => line.eligible_quantity + line.not_eligible_quantity + ("missing_quantity" in line ? (line.missing_quantity ?? 0) : 0) > 0);
      if (lines.length === 0) { setError("Hãy nhập số lượng thực nhận hoặc thiếu/mất hợp lệ."); return; }
      if (!item.pre_handover_recall && !item.delivery_attempt_id) { setError("Không tìm thấy lượt giao cần nhận trả."); return; }
      const payload = item.pre_handover_recall
        ? { recall_allocation_id: item.allocation_id, lines: lines.map((line) => ({ ...line, missing_quantity: "missing_quantity" in line ? (line.missing_quantity ?? 0) : 0 })) }
        : { delivery_attempt_id: item.delivery_attempt_id as string, lines: lines.map(({ allocation_item_id, eligible_quantity, not_eligible_quantity, condition_reason }) => ({ allocation_item_id, eligible_quantity, not_eligible_quantity, ...(condition_reason ? { condition_reason } : {}) })) };
      const signature = JSON.stringify(payload); const previous = keys[item.allocation_id]; const idempotencyKey = previous?.signature === signature ? previous.key : globalThis.crypto.randomUUID();
      setKeys((values) => ({ ...values, [item.allocation_id]: { key: idempotencyKey, signature } })); setBusy(true); setError(""); setNotice("");
      try {
        const receipt = await controlApi.confirmCarrierReturn(idempotencyKey, payload);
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
        setNotice(`Đã xác nhận phiếu trả ${receipt.id}; chỉ hàng đủ điều kiện được nhập tồn.`);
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
      <section className="management-card" role="status">
        Đang tải hàng trả…
      </section>
    );
  return (
    <>
      <div className="content-head">
        <div>
          <span className="eyebrow pink">{carrierMode ? "VẬN CHUYỂN GIẢ LẬP · HÀNG TRẢ" : "SPRINT 04 · HÀNG TRẢ"}</span>
          <h1>Xác nhận hàng thực tế về kho</h1>
          <p>Chỉ số lượng đã kiểm đếm mới được cộng lại tồn kho.</p>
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
        <h2>Lô có hàng chưa giao, chưa trả</h2>
        {eligible.length === 0 ? (
          <p>Không có hàng chờ xác nhận trả.</p>
        ) : (
          eligible.map((item) => (
            <article key={item.allocation_id} className="control-return">
              <header>
                <strong>
                  {item.order_code} · {carrierMode ? (item.tracking_code ?? "Vận đơn giả lập") : item.trip_code}
                </strong>
                <span className="role-pill">{item.warehouse_code}{item.pre_handover_recall ? " · THU HỒI TRƯỚC BÀN GIAO" : ""}</span>
              </header>
              <div className="table-scroll">
                <table className="management-table">
                  <thead>
                    <tr>
                      <th>Sản phẩm</th>
                      <th>Đã xuất</th>
                      <th>Đã giao</th>
                      <th>Đã trả</th>
                      <th>Có thể nhận</th>
                      <th>Thực nhận</th>
                      {carrierMode && <th>Không đủ điều kiện</th>}
                      {item.pre_handover_recall && <th>Thiếu/mất</th>}
                      {item.pre_handover_recall && <th>Chứng cứ ngoại lệ</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {item.lines.map((line) => (
                      <tr key={line.allocation_item_id}>
                        <td>
                          {line.product_code} · {line.product_name}
                        </td>
                        <td>{line.issued_quantity}</td>
                        <td>{line.delivered_quantity}</td>
                        <td>{line.returned_quantity}</td>
                        <td>{line.outstanding_quantity ?? line.returnable_quantity}</td>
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
                        {carrierMode && <td><input aria-label={`Số lượng không đủ điều kiện ${line.product_code}`} type="number" min="0" max={line.outstanding_quantity ?? line.returnable_quantity} value={notEligible[line.allocation_item_id] ?? "0"} onChange={(event) => setNotEligible((values) => ({ ...values, [line.allocation_item_id]: event.target.value }))} /></td>}
                        {item.pre_handover_recall && <td><input aria-label={`Số lượng thiếu mất ${line.product_code}`} type="number" min="0" max={line.outstanding_quantity ?? line.returnable_quantity} value={missing[line.allocation_item_id] ?? "0"} onChange={(event) => setMissing((values) => ({ ...values, [line.allocation_item_id]: event.target.value }))} /></td>}
                        {item.pre_handover_recall && <td><input aria-label={`Chứng cứ thu hồi ${line.product_code}`} value={evidence[line.allocation_item_id] ?? ""} onChange={(event) => setEvidence((values) => ({ ...values, [line.allocation_item_id]: event.target.value }))} /></td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="management-form">
                <label>
                  {item.pre_handover_recall ? "Lý do ngoại lệ" : "Lý do"}
                  <input
                    aria-label={`Lý do nhận trả ${item.order_code}`}
                    value={reasons[item.allocation_id] ?? ""}
                    onChange={(event) =>
                      setReasons((values) => ({
                        ...values,
                        [item.allocation_id]: event.target.value,
                      }))
                    }
                  />
                </label>
                <button
                  className="primary-button compact"
                  disabled={busy}
                  type="button"
                  onClick={() => void confirm(item)}
                >
                  {item.pre_handover_recall ? "Xác nhận thu hồi" : "Xác nhận hàng trả"} {item.order_code}
                </button>
              </div>
            </article>
          ))
        )}
      </section>
    </>
  );
}

export function ControlPage({ role, carrierMode = false }: { role: Role; carrierMode?: boolean }) {
  if (role === "WAREHOUSE_STAFF") return <WarehouseReturns carrierMode={carrierMode} />;
  if (role !== "COORDINATOR")
    return (
      <section className="connection-box">
        <span className="eyebrow pink">KHÔNG CÓ QUYỀN</span>
        <h1>Bạn không có quyền truy cập</h1>
        <p>
          Trung tâm điều hành chỉ dành cho điều phối viên và nhân viên kho đúng
          phạm vi.
        </p>
      </section>
    );
  if (carrierMode) return <CarrierRecovery />;
  return (
    <section className="management-page" aria-labelledby="control-title">
      <div className="content-head">
        <div>
          <span className="eyebrow pink">SPRINT 04 · CONTROL PLANE</span>
          <h1 id="control-title">Trung tâm điều hành</h1>
          <p>
            Cảnh báo, đề xuất giải thích được và KPI truy vết về dữ liệu nguồn.
          </p>
        </div>
      </div>
      <CoordinatorControl />
    </section>
  );
}
