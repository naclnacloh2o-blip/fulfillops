import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ApiError } from "../../shared/api/client";
import {
  EmptyState,
  OUTCOME_LABELS,
  ShipmentFlowStepper,
  SHIPMENT_STATUS_LABELS,
  StatusBadge,
  TRIP_STATUS_LABELS,
} from "../../shared/ui/ops-ui";
import {
  carrierDemoApi,
  type CarrierChoice,
  type EligibleAllocation,
  type Shipment,
} from "./carrier-demo-api";
import { transportApi, type Trip } from "./transport-api";

function errorText(error: unknown) {
  return error instanceof ApiError || error instanceof Error
    ? error.message
    : "Không thể hoàn tất thao tác.";
}

function displayTime(value: string | null | undefined) {
  return value
    ? new Intl.DateTimeFormat("vi-VN", {
        dateStyle: "short",
        timeStyle: "short",
        timeZone: "Asia/Ho_Chi_Minh",
      }).format(new Date(value))
    : "—";
}

function iso(value: string) {
  return new Date(`${value}:00+07:00`).toISOString();
}

export function CarrierDemoPage() {
  const [allocations, setAllocations] = useState<EligibleAllocation[]>([]);
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [history, setHistory] = useState<Trip[]>([]);
  const [selected, setSelected] = useState<Shipment | null>(null);
  const [editDue, setEditDue] = useState("");
  const [editCarrier, setEditCarrier] = useState("");
  const [editOptions, setEditOptions] = useState<CarrierChoice[]>([]);
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [filters, setFilters] = useState({
    q: "",
    status: "",
    handover_overdue: "",
    sort: "",
  });
  const [carriers, setCarriers] = useState<CarrierChoice[]>([]);
  const [form, setForm] = useState({
    allocation_id: "",
    carrier_id: "",
    handover_due_at: "",
    delivery_note: "",
  });
  const [reason, setReason] = useState("Điều chỉnh kế hoạch bàn giao đối tác");
  const [recallReason, setRecallReason] = useState(
    "Không thể tiếp tục bàn giao; yêu cầu kho thu hồi lô",
  );
  const [scenario, setScenario] = useState<
    "FULL" | "PARTIAL" | "FAILED" | "DEMO_SPLIT_A"
  >("FULL");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    const [eligible, shipmentPage, tripPage] = await Promise.all([
      carrierDemoApi.eligibleAllocations(),
      carrierDemoApi.listShipments(filters),
      transportApi.listTrips(),
    ]);
    setAllocations(eligible.items);
    setShipments(shipmentPage.items);
    setHistory(tripPage.items);
    if (selected) setSelected(await carrierDemoApi.getShipment(selected.id));
  }, [selected?.id, filters]);

  useEffect(() => {
    void load()
      .catch((err) => setError(errorText(err)))
      .finally(() => setLoading(false));
  }, [load]);

  useEffect(() => {
    if (!form.handover_due_at) {
      setCarriers([]);
      return;
    }
    void carrierDemoApi
      .eligibleCarriers(iso(form.handover_due_at))
      .then((page) => setCarriers(page.items))
      .catch((err) => setError(errorText(err)));
  }, [form.handover_due_at]);

  useEffect(() => {
    if (!editDue) return;
    let current = true;
    void carrierDemoApi
      .eligibleCarriers(iso(editDue))
      .then((page) => {
        if (current) setEditOptions(page.items);
      })
      .catch((err) => {
        if (current) setError(errorText(err));
      });
    return () => {
      current = false;
    };
  }, [editDue]);

  async function run(task: () => Promise<unknown>, success: string) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await task();
      await load();
      setNotice(success);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function create(event: FormEvent) {
    event.preventDefault();
    await run(
      () =>
        carrierDemoApi.createShipment({
          allocation_id: form.allocation_id,
          carrier_id: form.carrier_id,
          handover_due_at: iso(form.handover_due_at),
          delivery_note: form.delivery_note.trim() || null,
        }),
      "Đã tạo vận đơn nháp và giữ chỗ tiếp nhận tại đối tác.",
    );
  }

  async function open(id: string) {
    setBusy(true);
    try {
      const shipment = await carrierDemoApi.getShipment(id);
      setSelected(shipment);
      setEditDue(
        new Date(new Date(shipment.handover_due_at).getTime() + 7 * 3600_000)
          .toISOString()
          .slice(0, 16),
      );
      setEditCarrier(shipment.carrier_id);
      setCounts({});
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const lines = selected?.lines ?? [];
  const actualLines = lines.map((line) => ({
    allocation_item_id: line.allocation_item_id,
    actual_quantity: Number(counts[line.allocation_item_id] ?? line.quantity),
  }));
  const primaryOutcome = lines.find((line) => line.outcome)?.outcome ?? null;

  if (loading)
    return (
      <section className="ops-card" role="status">
        Đang tải phân hệ vận đơn đối tác…
      </section>
    );

  return (
    <section className="management-page" aria-labelledby="carrier-title">
      <div className="content-head">
        <div>
          <span className="eyebrow">
            <span className="dot" /> ĐIỀU PHỐI ĐỐI TÁC VẬN CHUYỂN
          </span>
          <h1 id="carrier-title">Vận đơn đối tác</h1>
          <p>
            Khởi tạo vận đơn từ lô đã xuất kho, giữ chỗ năng lực đối tác, bàn
            giao nguyên lô và đối soát kết quả giao hàng.
          </p>
        </div>
        <span className="role-pill">
          <span className="dot" /> ĐỐI TÁC VẬN CHUYỂN
        </span>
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
            <h2>Quy trình bàn giao & đối soát vận đơn</h2>
            <p className="ops-card__desc">
              {selected
                ? `Đang theo dõi vận đơn ${selected.tracking_code} (${SHIPMENT_STATUS_LABELS[selected.status]})`
                : "Chọn lô đã xuất kho để khởi tạo vận đơn hoặc mở một vận đơn bên dưới để cập nhật tiến trình."}
            </p>
          </div>
          {selected && (
            <StatusBadge
              status={selected.status}
              label={SHIPMENT_STATUS_LABELS[selected.status]}
            />
          )}
        </div>
        <ShipmentFlowStepper
          shipmentStatus={selected?.status ?? null}
          outcome={primaryOutcome}
        />
      </section>

      <section className="ops-card">
        <div className="ops-card__header">
          <div>
            <h2>Tạo vận đơn nháp</h2>
            <p className="ops-card__desc">
              Chọn lô hàng đã xuất kho, ấn định thời hạn bàn giao và đối tác còn
              hạn mức tiếp nhận trong ngày.
            </p>
          </div>
          <StatusBadge
            tone="info"
            label={`${allocations.length} lô sẵn sàng tạo vận đơn`}
          />
        </div>

        <form onSubmit={(event) => void create(event)}>
          <div className="ops-grid">
            <label>
              Lô đã xuất
              <select
                required
                value={form.allocation_id}
                onChange={(e) =>
                  setForm({ ...form, allocation_id: e.target.value })
                }
              >
                <option value="">Chọn lô hàng đã xuất kho</option>
                {allocations.map((item) => (
                  <option key={item.id} value={item.allocation_id ?? item.id}>
                    {item.order_code} · Kho {item.warehouse_code}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Hạn bàn giao
              <input
                required
                type="datetime-local"
                value={form.handover_due_at}
                onChange={(e) =>
                  setForm({
                    ...form,
                    handover_due_at: e.target.value,
                    carrier_id: "",
                  })
                }
              />
            </label>

            <label>
              Đối tác
              <select
                aria-label="Đối tác"
                required
                value={form.carrier_id}
                onChange={(e) =>
                  setForm({ ...form, carrier_id: e.target.value })
                }
              >
                <option value="">Chọn đối tác còn chỗ tiếp nhận</option>
                {carriers.map((carrier) => (
                  <option
                    key={carrier.id}
                    value={carrier.id}
                    disabled={!carrier.eligible}
                  >
                    {carrier.code} · còn {carrier.remaining_capacity ?? "—"}/
                    {carrier.daily_lot_limit ?? "—"} lô
                    {carrier.eligible
                      ? ""
                      : ` · ${carrier.exclusion_reasons.join(", ")}`}
                  </option>
                ))}
              </select>
            </label>

            <label className="ops-field--full">
              Ghi chú bàn giao cho đối tác
              <input
                maxLength={500}
                placeholder="Hướng dẫn bốc xếp, khung giờ tiếp nhận hoặc lưu ý hàng dễ vỡ (tùy chọn)"
                value={form.delivery_note}
                onChange={(e) =>
                  setForm({ ...form, delivery_note: e.target.value })
                }
              />
            </label>
          </div>

          <div className="ops-card__footer">
            <span className="ops-card__desc">
              Hệ thống tự động khóa chỗ trong hạn mức ngày của đối tác ngay khi
              tạo vận đơn nháp.
            </span>
            <div className="ops-card__footer-end">
              <button className="primary-button compact" disabled={busy}>
                Tạo và giữ chỗ
              </button>
            </div>
          </div>
        </form>

        <div className="exception-panel exception-panel--warning">
          <div className="exception-panel__head">
            <strong>Thao tác ngoại lệ · Thu hồi lô trước bàn giao</strong>
            <p>
              Sử dụng khi lô hàng đã xuất kho ở ô &ldquo;Lô đã xuất&rdquo; bên
              trên phát sinh sự cố không thể tạo vận đơn. Kho sẽ kiểm đếm thực
              nhận trước khi cộng lại tồn.
            </p>
          </div>
          <div className="ops-grid ops-grid--2">
            <label>
              Lý do thu hồi trước bàn giao
              <input
                maxLength={500}
                value={recallReason}
                onChange={(event) => setRecallReason(event.target.value)}
              />
            </label>
            <div className="exception-panel__actions">
              <button
                type="button"
                className="danger-button"
                disabled={busy || !form.allocation_id || !recallReason.trim()}
                onClick={() =>
                  void run(
                    () =>
                      carrierDemoApi.recallAllocation(
                        form.allocation_id,
                        recallReason.trim(),
                      ),
                    "Đã yêu cầu kho thu hồi lô; tồn kho chỉ cập nhật sau khi kho xác nhận thực nhận.",
                  )
                }
              >
                Thu hồi lô chưa có vận đơn
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="ops-card">
        <div className="ops-card__header">
          <div>
            <h2>Danh sách vận đơn</h2>
            <p className="ops-card__desc">
              Lọc theo mã vận đơn, trạng thái xử lý hoặc cảnh báo quá hạn bàn
              giao.
            </p>
          </div>
          <StatusBadge tone="neutral" label={`${shipments.length} vận đơn`} />
        </div>

        <div className="ops-grid ops-grid--4" style={{ marginBottom: "16px" }}>
          <label>
            Tìm vận đơn
            <input
              type="search"
              placeholder="Mã vận đơn hoặc mã đơn…"
              value={filters.q}
              onChange={(event) =>
                setFilters({ ...filters, q: event.target.value })
              }
            />
          </label>
          <label>
            Trạng thái
            <select
              value={filters.status}
              onChange={(event) =>
                setFilters({ ...filters, status: event.target.value })
              }
            >
              <option value="">Tất cả trạng thái</option>
              {Object.entries(SHIPMENT_STATUS_LABELS).map(([value, label]) => (
                <option value={value} key={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Quá hạn bàn giao
            <select
              value={filters.handover_overdue}
              onChange={(event) =>
                setFilters({ ...filters, handover_overdue: event.target.value })
              }
            >
              <option value="">Tất cả</option>
              <option value="true">Quá hạn bàn giao</option>
              <option value="false">Trong hạn hoặc đã xử lý</option>
            </select>
          </label>
          <label>
            Sắp xếp
            <select
              value={filters.sort}
              onChange={(event) =>
                setFilters({ ...filters, sort: event.target.value })
              }
            >
              <option value="">Tạo gần nhất</option>
              <option value="handover_due_at_asc">
                Hạn bàn giao sớm trước
              </option>
              <option value="handover_due_at_desc">
                Hạn bàn giao muộn trước
              </option>
            </select>
          </label>
        </div>

        {shipments.length === 0 ? (
          <EmptyState
            title="Chưa có vận đơn đối tác phù hợp"
            description="Hãy khởi tạo vận đơn mới từ lô hàng đã xuất kho hoặc điều chỉnh bộ lọc tra cứu."
          />
        ) : (
          <div className="table-scroll">
            <table className="management-table">
              <thead>
                <tr>
                  <th scope="col">Mã vận đơn</th>
                  <th scope="col">Đơn hàng · Kho xuất</th>
                  <th scope="col">Đối tác vận chuyển</th>
                  <th scope="col">Hạn bàn giao</th>
                  <th scope="col">Trạng thái</th>
                  <th scope="col" className="num-col">
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody>
                {shipments.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.tracking_code}</strong>
                      <small className="transport-secondary">
                        Phiếu vận đơn đối tác
                      </small>
                    </td>
                    <td>
                      <strong>{item.order_code}</strong> ·{" "}
                      {item.warehouse_code ?? item.warehouse_id}
                    </td>
                    <td>
                      {item.carrier_code} · {item.carrier_name}
                    </td>
                    <td>
                      <div className="badge-group">
                        <span
                          className={item.handover_overdue ? "danger-text" : ""}
                        >
                          {displayTime(item.handover_due_at)}
                        </span>
                        {item.handover_overdue && (
                          <StatusBadge tone="warning" label="Quá hạn" />
                        )}
                      </div>
                    </td>
                    <td>
                      <StatusBadge
                        status={item.status}
                        label={SHIPMENT_STATUS_LABELS[item.status]}
                      />
                    </td>
                    <td className="num-col">
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => void open(item.id)}
                      >
                        Chi tiết
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selected && (
        <section className="ops-card">
          <div className="ops-card__header">
            <div>
              <span className="eyebrow">CHI TIẾT VẬN ĐƠN ĐỐI TÁC</span>
              <h2 style={{ marginTop: "6px" }}>
                {selected.tracking_code}{" "}
                <StatusBadge
                  status={selected.status}
                  label={SHIPMENT_STATUS_LABELS[selected.status]}
                />
              </h2>
              <p className="ops-card__desc">
                Đơn {selected.order_code} · Đối tác {selected.carrier_code} (
                {selected.carrier_name}) · Hạn giao đủ đơn:{" "}
                {displayTime(selected.order_expected_delivery_at)}
              </p>
            </div>
          </div>

          <div className="ops-card__body">
            <div className="table-scroll">
              <table className="management-table">
                <thead>
                  <tr>
                    <th scope="col">Sản phẩm</th>
                    <th scope="col" className="num-col">
                      Số lượng lô
                    </th>
                    <th scope="col">Đối tác thực nhận</th>
                    <th scope="col" className="num-col">
                      Đã giao khách
                    </th>
                    <th scope="col">Kết quả đối soát</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((line) => (
                    <tr key={line.allocation_item_id}>
                      <td>
                        <strong>{line.product_code}</strong> ·{" "}
                        {line.product_name}
                      </td>
                      <td className="num-col">{line.quantity}</td>
                      <td>
                        {selected.status === "DRAFT" ? (
                          <input
                            type="number"
                            min="0"
                            step="1"
                            aria-label={`Thực nhận ${line.product_code}`}
                            value={
                              counts[line.allocation_item_id] ?? line.quantity
                            }
                            onChange={(event) =>
                              setCounts({
                                ...counts,
                                [line.allocation_item_id]: event.target.value,
                              })
                            }
                          />
                        ) : selected.status === "CANCELLED" ? (
                          "—"
                        ) : (
                          line.quantity
                        )}
                      </td>
                      <td className="num-col">
                        {line.delivered_quantity ?? "—"}
                      </td>
                      <td>
                        {line.outcome ? (
                          <span className="badge-group">
                            <StatusBadge
                              status={line.outcome}
                              label={
                                OUTCOME_LABELS[line.outcome] ?? line.outcome
                              }
                            />
                            {line.reason && <small>{line.reason}</small>}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="ops-grid ops-grid--2">
              <label className="ops-field--full">
                Lý do / chứng cứ biên bản
                <input
                  value={reason}
                  maxLength={500}
                  placeholder="Ghi nhận số biên bản bàn giao hoặc lý do điều chỉnh"
                  onChange={(e) => setReason(e.target.value)}
                />
              </label>
            </div>

            {selected.status === "DRAFT" && (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  const due = iso(editDue);
                  const changes = { expected_version: selected.version, reason };
                  void run(
                    () =>
                      carrierDemoApi.updateShipment(selected.id, {
                        ...changes,
                        ...(editCarrier !== selected.carrier_id
                          ? { carrier_id: editCarrier }
                          : {}),
                        ...(due.slice(0, 16) !==
                        selected.handover_due_at.slice(0, 16)
                          ? { handover_due_at: due }
                          : {}),
                      }),
                    "Đã cập nhật kế hoạch bàn giao vận đơn.",
                  );
                }}
              >
                <div className="ops-grid">
                  <label>
                    Hạn bàn giao mới
                    <input
                      required
                      type="datetime-local"
                      value={editDue}
                      onChange={(event) => setEditDue(event.target.value)}
                    />
                  </label>
                  <label>
                    Đối tác nhận lô
                    <select
                      required
                      value={editCarrier}
                      onChange={(event) => setEditCarrier(event.target.value)}
                    >
                      {!editOptions.some(
                        (option) => option.id === selected.carrier_id,
                      ) && (
                        <option value={selected.carrier_id}>
                          {selected.carrier_code}
                        </option>
                      )}
                      {editOptions.map((option) => (
                        <option
                          key={option.id}
                          value={option.id}
                          disabled={
                            !option.eligible &&
                            option.id !== selected.carrier_id
                          }
                        >
                          {option.code}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div>
                    <button
                      className="secondary-button"
                      disabled={busy || !editDue || !editCarrier}
                    >
                      Lưu kế hoạch bàn giao
                    </button>
                  </div>
                </div>
              </form>
            )}

            {selected.status === "DRAFT" && (
              <>
                <div className="ops-card__footer">
                  <span className="ops-card__desc">
                    Xác nhận đối tác đã kiểm đếm đủ toàn bộ kiện hàng trong lô
                    tại cửa xuất kho.
                  </span>
                  <div className="ops-card__footer-end">
                    <button
                      type="button"
                      className="primary-button compact"
                      disabled={busy}
                      onClick={() =>
                        void run(
                          () =>
                            carrierDemoApi.handover(selected.id, {
                              expected_version: selected.version,
                              lines: actualLines,
                              evidence: reason,
                            }),
                          "Đã xác nhận bàn giao đủ nguyên lô cho đối tác.",
                        )
                      }
                    >
                      Bàn giao nguyên lô
                    </button>
                  </div>
                </div>

                <div className="exception-panel">
                  <div className="exception-panel__head">
                    <strong>
                      Xử lý ngoại lệ · Từ chối nhận, hủy vận đơn hoặc thu hồi lô
                    </strong>
                    <p>
                      Dùng khi đối tác từ chối nhận bàn giao do chênh lệch số
                      lượng, cần hủy vận đơn để đổi phương án hoặc yêu cầu kho
                      thu hồi lại toàn bộ lô.
                    </p>
                  </div>
                  <div className="exception-panel__actions">
                    <button
                      type="button"
                      className="secondary-button"
                      disabled={busy}
                      onClick={() =>
                        void run(
                          () =>
                            carrierDemoApi.rejectHandover(selected.id, {
                              expected_version: selected.version,
                              reason,
                              lines: actualLines.filter(
                                (line, index) =>
                                  line.actual_quantity !==
                                  lines[index].quantity,
                              ),
                            }),
                          "Đã ghi nhận đối tác từ chối bàn giao; vận đơn giữ trạng thái nháp để xử lý.",
                        )
                      }
                    >
                      Ghi từ chối bàn giao
                    </button>
                    <button
                      type="button"
                      className="danger-button"
                      disabled={busy}
                      onClick={() =>
                        void run(
                          () =>
                            carrierDemoApi.cancelShipment(
                              selected.id,
                              selected.version,
                              reason,
                            ),
                          "Đã hủy vận đơn và giải phóng hạn mức giữ chỗ.",
                        )
                      }
                    >
                      Hủy vận đơn
                    </button>
                    <button
                      type="button"
                      className="danger-button"
                      disabled={busy || !reason.trim()}
                      onClick={() =>
                        void run(
                          () =>
                            carrierDemoApi.recallAllocation(
                              selected.allocation_id,
                              reason.trim(),
                            ),
                          "Đã hủy vận đơn nháp và yêu cầu kho thu hồi lô; tồn kho chờ kho kiểm nhận.",
                        )
                      }
                    >
                      Yêu cầu thu hồi lô
                    </button>
                  </div>
                </div>
              </>
            )}

            {selected.status === "HANDED_OVER" && (
              <div className="ops-card__footer">
                <div className="ops-grid ops-grid--2" style={{ flex: 1 }}>
                  <label>
                    Kịch bản giao hàng
                    <select
                      value={scenario}
                      onChange={(e) =>
                        setScenario(e.target.value as typeof scenario)
                      }
                    >
                      <option value="FULL">Giao đủ toàn bộ</option>
                      <option value="PARTIAL">Giao một phần</option>
                      <option value="FAILED">Giao thất bại</option>
                      <option value="DEMO_SPLIT_A">Kịch bản tách lô mẫu</option>
                    </select>
                  </label>
                </div>
                <div className="ops-card__footer-end">
                  <button
                    type="button"
                    className="primary-button compact"
                    disabled={busy}
                    onClick={() =>
                      void run(
                        () =>
                          carrierDemoApi.recordResult(
                            selected.id,
                            selected.version,
                            scenario,
                          ),
                        "Đã ghi nhận kết quả giao hàng từ đối tác.",
                      )
                    }
                  >
                    Ghi kết quả giao
                  </button>
                </div>
              </div>
            )}

            {selected.status === "RESULT_RECORDED" && (
              <div className="ops-card__footer">
                <span className="ops-card__desc">
                  Phát thông báo hàng không giao được đang quay về kho để bộ
                  phận kho chuẩn bị kiểm nhận.
                </span>
                <div className="ops-card__footer-end">
                  <button
                    type="button"
                    className="primary-button compact"
                    disabled={busy}
                    onClick={() =>
                      void run(
                        () =>
                          carrierDemoApi.expectReturn(
                            selected.id,
                            selected.version,
                          ),
                        "Đã phát tín hiệu dự kiến hoàn hàng; kho cần kiểm đếm thực nhận để cộng tồn.",
                      )
                    }
                  >
                    Báo dự kiến hoàn
                  </button>
                </div>
              </div>
            )}

            {!!selected.audit?.length && (
              <details>
                <summary>Nhật ký xử lý vận đơn</summary>
                <ul>
                  {selected.audit.map((entry, i) => (
                    <li key={i}>
                      {displayTime(entry.created_at)} ·{" "}
                      <strong>{entry.action}</strong>
                      {entry.reason ? ` · ${entry.reason}` : ""}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        </section>
      )}

      <section className="ops-card">
        <div className="ops-card__header">
          <div>
            <h2>Lịch sử chuyến giao nội bộ trước chuyển đổi</h2>
            <p className="ops-card__desc">
              Dữ liệu đội xe và chuyến giao nội bộ cũ được lưu trữ ở chế độ chỉ
              đọc để phục vụ tra cứu đối soát.
            </p>
          </div>
          <StatusBadge tone="neutral" label="Chỉ đọc" />
        </div>

        {history.length === 0 ? (
          <EmptyState
            compact
            title="Không có chuyến giao lịch sử"
            description="Chưa ghi nhận chuyến giao nội bộ nào trước thời điểm chuyển sang đối tác vận chuyển."
          />
        ) : (
          <div className="table-scroll">
            <table className="management-table">
              <thead>
                <tr>
                  <th scope="col">Mã chuyến</th>
                  <th scope="col">Kho xuất</th>
                  <th scope="col">Tài xế</th>
                  <th scope="col">Phương tiện</th>
                  <th scope="col">Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {history.map((trip) => (
                  <tr key={trip.id}>
                    <td>
                      <strong>{trip.trip_code}</strong>
                    </td>
                    <td>{trip.warehouse_code}</td>
                    <td>{trip.driver_name}</td>
                    <td>
                      {trip.vehicle_code} · {trip.plate_number}
                    </td>
                    <td>
                      <StatusBadge
                        status={trip.status}
                        label={TRIP_STATUS_LABELS[trip.status] ?? trip.status}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  );
}
