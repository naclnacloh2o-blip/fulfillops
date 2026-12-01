import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ApiError } from "../../shared/api/client";
import {
  carrierDemoApi,
  type CarrierChoice,
  type EligibleAllocation,
  type Shipment,
} from "./carrier-demo-api";
import { transportApi, type Trip } from "./transport-api";

const statusLabel = {
  DRAFT: "Nháp",
  HANDED_OVER: "Đã bàn giao",
  RESULT_RECORDED: "Đã có kết quả",
  CANCELLED: "Đã hủy",
};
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
  const [reason, setReason] = useState("Điều chỉnh vận đơn giả lập");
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
      "Đã tạo vận đơn nháp và giữ chỗ tiếp nhận.",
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

  if (loading)
    return (
      <section className="management-card" role="status">
        Đang tải vận chuyển giả lập…
      </section>
    );
  return (
    <section className="management-page" aria-labelledby="carrier-title">
      <div className="content-head">
        <div>
          <span className="eyebrow pink">VẬN CHUYỂN GIẢ LẬP</span>
          <h1 id="carrier-title">Vận đơn đối tác</h1>
          <p>
            Tạo vận đơn từ lô đã xuất, bàn giao nguyên lô và ghi đúng một kết
            quả local.
          </p>
        </div>
        <span className="role-pill">DEMO · OFFLINE</span>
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
        <h2>Tạo vận đơn nháp</h2>
        <form
          className="management-form"
          onSubmit={(event) => void create(event)}
        >
          <label>
            Lô đã xuất
            <select
              required
              value={form.allocation_id}
              onChange={(e) =>
                setForm({ ...form, allocation_id: e.target.value })
              }
            >
              <option value="">Chọn lô</option>
              {allocations.map((item) => (
                <option key={item.id} value={item.allocation_id ?? item.id}>
                  {item.order_code} · {item.warehouse_code}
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
              onChange={(e) => setForm({ ...form, carrier_id: e.target.value })}
            >
              <option value="">Chọn đối tác còn chỗ</option>
              {carriers.map((carrier) => (
                <option
                  key={carrier.id}
                  value={carrier.id}
                  disabled={!carrier.eligible}
                >
                  {carrier.code} · còn {carrier.remaining_capacity ?? "—"}/
                  {carrier.daily_lot_limit ?? "—"}
                  {carrier.eligible
                    ? ""
                    : ` · ${carrier.exclusion_reasons.join(", ")}`}
                </option>
              ))}
            </select>
          </label>
          <label>
            Ghi chú
            <input
              maxLength={500}
              value={form.delivery_note}
              onChange={(e) =>
                setForm({ ...form, delivery_note: e.target.value })
              }
            />
          </label>
          <button className="primary-button compact" disabled={busy}>
            Tạo và giữ chỗ
          </button>
          <label>
            Lý do thu hồi trước bàn giao
            <input
              maxLength={500}
              value={recallReason}
              onChange={(event) => setRecallReason(event.target.value)}
            />
          </label>
          <button
            type="button"
            className="text-button danger"
            disabled={busy || !form.allocation_id || !recallReason.trim()}
            onClick={() =>
              void run(
                () =>
                  carrierDemoApi.recallAllocation(
                    form.allocation_id,
                    recallReason.trim(),
                  ),
                "Đã yêu cầu kho thu hồi lô; tồn kho chưa thay đổi.",
              )
            }
          >
            Thu hồi lô chưa có vận đơn
          </button>
        </form>
      </section>
      <section className="management-card">
        <h2>Danh sách vận đơn</h2>
        <div className="management-form">
          <label>
            Tìm vận đơn
            <input
              type="search"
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
              <option value="">Tất cả</option>
              {Object.entries(statusLabel).map(([value, label]) => (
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
              <option value="true">Quá hạn</option>
              <option value="false">Còn hạn hoặc đã xử lý</option>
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
        <div className="table-scroll">
          <table className="management-table">
            <thead>
              <tr>
                <th>Mã vận đơn</th>
                <th>Đơn · kho</th>
                <th>Đối tác</th>
                <th>Hạn bàn giao</th>
                <th>Trạng thái</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {shipments.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>{item.tracking_code}</strong>
                    <small className="transport-secondary">
                      Vận chuyển giả lập
                    </small>
                  </td>
                  <td>
                    {item.order_code} ·{" "}
                    {item.warehouse_code ?? item.warehouse_id}
                  </td>
                  <td>
                    {item.carrier_code} · {item.carrier_name}
                  </td>
                  <td className={item.handover_overdue ? "danger-text" : ""}>
                    {displayTime(item.handover_due_at)}
                    {item.handover_overdue ? " · QUÁ HẠN" : ""}
                  </td>
                  <td>{statusLabel[item.status]}</td>
                  <td>
                    <button
                      type="button"
                      className="text-button"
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
      </section>
      {selected && (
        <section className="management-card">
          <div className="control-heading">
            <div>
              <span className="eyebrow pink">VẬN CHUYỂN GIẢ LẬP</span>
              <h2>
                {selected.tracking_code} · {statusLabel[selected.status]}
              </h2>
              <p>
                {selected.order_code} · {selected.carrier_code} · hạn giao đủ{" "}
                {displayTime(selected.order_expected_delivery_at)}
              </p>
            </div>
          </div>
          <div className="table-scroll">
            <table className="management-table">
              <thead>
                <tr>
                  <th>Sản phẩm</th>
                  <th>Số lượng lô</th>
                  <th>Đối tác nhận</th>
                  <th>Đã giao</th>
                  <th>Kết quả</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line) => (
                  <tr key={line.allocation_item_id}>
                    <td>
                      {line.product_code} · {line.product_name}
                    </td>
                    <td>{line.quantity}</td>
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
                    <td>{line.delivered_quantity ?? "—"}</td>
                    <td>
                      {line.outcome ?? "—"}
                      {line.reason ? ` · ${line.reason}` : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <label className="admin-reason">
            Lý do/chứng cứ
            <input
              value={reason}
              maxLength={500}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          {selected.status === "DRAFT" && (
            <form
              className="management-form"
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
                  "Đã cập nhật kế hoạch bàn giao.",
                );
              }}
            >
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
                        !option.eligible && option.id !== selected.carrier_id
                      }
                    >
                      {option.code}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="primary-button compact"
                disabled={busy || !editDue || !editCarrier}
              >
                Lưu kế hoạch bàn giao
              </button>
            </form>
          )}
          <div className="management-toolbar">
            {selected.status === "DRAFT" && (
              <>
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
                      "Đã bàn giao đủ nguyên lô cho đối tác.",
                    )
                  }
                >
                  Bàn giao nguyên lô
                </button>
                <button
                  type="button"
                  className="text-button"
                  disabled={busy}
                  onClick={() =>
                    void run(
                      () =>
                        carrierDemoApi.rejectHandover(selected.id, {
                          expected_version: selected.version,
                          reason,
                          lines: actualLines.filter(
                            (line, index) =>
                              line.actual_quantity !== lines[index].quantity,
                          ),
                        }),
                      "Đã ghi nhận đối tác từ chối; vận đơn vẫn ở trạng thái nháp.",
                    )
                  }
                >
                  Ghi từ chối bàn giao
                </button>
                <button
                  type="button"
                  className="text-button danger"
                  disabled={busy}
                  onClick={() =>
                    void run(
                      () =>
                        carrierDemoApi.cancelShipment(
                          selected.id,
                          selected.version,
                          reason,
                        ),
                      "Đã hủy vận đơn và giải phóng chỗ.",
                    )
                  }
                >
                  Hủy vận đơn
                </button>
                <button
                  type="button"
                  className="text-button danger"
                  disabled={busy || !reason.trim()}
                  onClick={() =>
                    void run(
                      () =>
                        carrierDemoApi.recallAllocation(
                          selected.allocation_id,
                          reason.trim(),
                        ),
                      "Đã hủy vận đơn nháp và yêu cầu kho thu hồi lô; tồn kho chưa thay đổi.",
                    )
                  }
                >
                  Yêu cầu thu hồi lô
                </button>
              </>
            )}
            {selected.status === "HANDED_OVER" && (
              <>
                <label>
                  Kịch bản local
                  <select
                    value={scenario}
                    onChange={(e) =>
                      setScenario(e.target.value as typeof scenario)
                    }
                  >
                    <option value="FULL">Giao đủ</option>
                    <option value="PARTIAL">Giao một phần</option>
                    <option value="FAILED">Giao thất bại</option>
                    <option value="DEMO_SPLIT_A">Fixture DEMO_SPLIT_A</option>
                  </select>
                </label>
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
                      "Đã ghi kết quả giả lập duy nhất.",
                    )
                  }
                >
                  Ghi kết quả local
                </button>
              </>
            )}
            {selected.status === "RESULT_RECORDED" && (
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
                    "Đã phát tín hiệu dự kiến hoàn; kho vẫn phải xác nhận thực nhận.",
                  )
                }
              >
                Báo dự kiến hoàn
              </button>
            )}
          </div>
          {!!selected.audit?.length && (
            <details>
              <summary>Lịch sử vận đơn</summary>
              <ul>
                {selected.audit.map((entry, i) => (
                  <li key={i}>
                    {displayTime(entry.created_at)} · {entry.action}
                    {entry.reason ? ` · ${entry.reason}` : ""}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      )}
      <section className="management-card">
        <h2>Lịch sử chuyến cũ · chỉ đọc</h2>
        <p className="field-hint">
          Xe, tài xế và chuyến cũ chỉ phục vụ tra cứu sau chuyển đổi.
        </p>
        {history.length === 0 ? (
          <p>Không có chuyến lịch sử.</p>
        ) : (
          <div className="table-scroll">
            <table className="management-table">
              <thead>
                <tr>
                  <th>Chuyến</th>
                  <th>Kho</th>
                  <th>Tài xế</th>
                  <th>Xe</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {history.map((trip) => (
                  <tr key={trip.id}>
                    <td>{trip.trip_code}</td>
                    <td>{trip.warehouse_code}</td>
                    <td>{trip.driver_name}</td>
                    <td>
                      {trip.vehicle_code} · {trip.plate_number}
                    </td>
                    <td>{trip.status}</td>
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
