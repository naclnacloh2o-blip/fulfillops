import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { ApiError } from "../../shared/api/client";
import {
  EmptyState,
  SHIPMENT_STATUS_LABELS,
  StatusBadge,
} from "../../shared/ui/ops-ui";
import {
  carrierShipmentApi,
  type CarrierChoice,
  type CarrierShipment,
  type EligibleAllocation,
} from "./carrier-shipment-api";

const EXCLUSION_LABELS: Record<string, string> = {
  CARRIER_INACTIVE: "Đối tác đã tắt",
  CARRIER_CAPACITY_NOT_CONFIGURED: "Chưa cấu hình hạn mức",
  CARRIER_DAILY_CAPACITY_EXCEEDED: "Đã hết chỗ trong ngày",
};

function errorText(error: unknown, fallback: string) {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : fallback;
}

function displayTime(value: string | null | undefined) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(value));
}

function defaultVietnamDateTimeLocal() {
  const future = new Date(Date.now() + 2 * 3_600_000 + 7 * 3_600_000);
  return future.toISOString().slice(0, 16);
}

function toVietnamLocalInput(iso: string) {
  return new Date(new Date(iso).getTime() + 7 * 3_600_000)
    .toISOString()
    .slice(0, 16);
}

function toVietnamIso(localValue: string) {
  const normalized =
    localValue.length === 16 ? `${localValue}:00+07:00` : `${localValue}+07:00`;
  return new Date(normalized).toISOString();
}

export function CarrierHandoverPanel() {
  const [allocations, setAllocations] = useState<EligibleAllocation[]>([]);
  const [carriers, setCarriers] = useState<CarrierChoice[]>([]);
  const [carrierMeta, setCarrierMeta] = useState<{
    businessDate: string;
    overallReason?: string;
  }>({ businessDate: "" });
  const [shipments, setShipments] = useState<CarrierShipment[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [selectedDetail, setSelectedDetail] = useState<CarrierShipment | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // UC-033 create form
  const [allocationId, setAllocationId] = useState("");
  const [handoverDueLocal, setHandoverDueLocal] = useState(
    defaultVietnamDateTimeLocal,
  );
  const [carrierId, setCarrierId] = useState("");
  const [deliveryNote, setDeliveryNote] = useState("");

  // List filters
  const [searchQ, setSearchQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [overdueFilter, setOverdueFilter] = useState("");

  // UC-033 edit / cancel draft
  const [editCarrierId, setEditCarrierId] = useState("");
  const [editDueLocal, setEditDueLocal] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editReason, setEditReason] = useState("");
  const [cancelReason, setCancelReason] = useState("");

  // UC-034 handover / discrepancy
  const [actualQuantities, setActualQuantities] = useState<
    Record<string, string>
  >({});
  const [evidence, setEvidence] = useState("");
  const [rejectReason, setRejectReason] = useState("");

  const loadCarriersFor = useCallback(async (localDateTime: string) => {
    if (!localDateTime) return;
    try {
      const iso = toVietnamIso(localDateTime);
      const data = await carrierShipmentApi.eligibleCarriers(iso);
      setCarriers(data.items);
      setCarrierMeta({
        businessDate: data.business_date,
        overallReason: data.overall_reason,
      });
      setCarrierId((current) => {
        if (current && data.items.some((c) => c.id === current && c.eligible)) {
          return current;
        }
        return data.items.find((c) => c.eligible)?.id ?? "";
      });
    } catch (err) {
      setError(errorText(err, "Không thể kiểm tra sức chứa đối tác."));
    }
  }, []);

  const loadDetail = useCallback(async (id: string) => {
    if (!id) {
      setSelectedDetail(null);
      return;
    }
    try {
      const detail = await carrierShipmentApi.getShipment(id);
      setSelectedDetail(detail);
      setEditCarrierId(detail.carrier_id);
      setEditDueLocal(toVietnamLocalInput(detail.handover_due_at));
      setEditNote(detail.delivery_note ?? "");
      setEditReason("");
      setCancelReason("");
      setEvidence("");
      setRejectReason("");
      setActualQuantities(
        Object.fromEntries(
          detail.lines.map((line) => [
            line.allocation_item_id,
            String(line.quantity),
          ]),
        ),
      );
    } catch (err) {
      setError(errorText(err, "Không thể tải chi tiết vận đơn."));
    }
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [allocRes, shipRes] = await Promise.all([
        carrierShipmentApi.eligibleAllocations(),
        carrierShipmentApi.listShipments({
          q: searchQ,
          status: statusFilter,
          handover_overdue: overdueFilter,
        }),
      ]);
      setAllocations(allocRes.items);
      setAllocationId((current) =>
        current && allocRes.items.some((a) => a.id === current)
          ? current
          : (allocRes.items[0]?.id ?? ""),
      );
      setShipments(shipRes.items);
      const nextSelected =
        selectedId && shipRes.items.some((s) => s.id === selectedId)
          ? selectedId
          : (shipRes.items[0]?.id ?? "");
      setSelectedId(nextSelected);
      if (nextSelected) {
        await loadDetail(nextSelected);
      } else {
        setSelectedDetail(null);
      }
    } catch (err) {
      setError(errorText(err, "Không thể tải dữ liệu vận đơn Carrier."));
    } finally {
      setLoading(false);
    }
  }, [loadDetail, overdueFilter, searchQ, selectedId, statusFilter]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    void loadCarriersFor(handoverDueLocal);
  }, [handoverDueLocal, loadCarriersFor]);

  const selectedShipment = useMemo(
    () =>
      selectedDetail?.id === selectedId
        ? selectedDetail
        : (shipments.find((s) => s.id === selectedId) ?? null),
    [selectedDetail, selectedId, shipments],
  );

  async function handleCreateShipment(event: FormEvent) {
    event.preventDefault();
    if (!allocationId || !carrierId || !handoverDueLocal) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const created = await carrierShipmentApi.createShipment({
        allocation_id: allocationId,
        carrier_id: carrierId,
        handover_due_at: toVietnamIso(handoverDueLocal),
        delivery_note: deliveryNote.trim() ? deliveryNote.trim() : null,
      });
      setNotice(`Đã tạo vận đơn nháp ${created.tracking_code}.`);
      setDeliveryNote("");
      setSelectedId(created.id);
      await loadAll();
      await loadCarriersFor(handoverDueLocal);
    } catch (err) {
      setError(errorText(err, "Không thể tạo vận đơn nháp."));
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateDraft(event: FormEvent) {
    event.preventDefault();
    if (!selectedShipment) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const nextIso = toVietnamIso(editDueLocal);
      const carrierChanged = editCarrierId !== selectedShipment.carrier_id;
      const dueChanged =
        editDueLocal !== toVietnamLocalInput(selectedShipment.handover_due_at);
      const updated = await carrierShipmentApi.updateShipment(
        selectedShipment.id,
        {
          expected_version: selectedShipment.version,
          ...(carrierChanged ? { carrier_id: editCarrierId } : {}),
          ...(dueChanged ? { handover_due_at: nextIso } : {}),
          delivery_note: editNote.trim() ? editNote.trim() : null,
          ...(editReason.trim() ? { reason: editReason.trim() } : {}),
        },
      );
      setNotice(`Đã cập nhật vận đơn ${updated.tracking_code}.`);
      await loadAll();
      await loadCarriersFor(handoverDueLocal);
    } catch (err) {
      setError(errorText(err, "Không thể cập nhật vận đơn nháp."));
    } finally {
      setBusy(false);
    }
  }

  async function handleCancelDraft() {
    if (!selectedShipment) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const cancelled = await carrierShipmentApi.cancelShipment(
        selectedShipment.id,
        selectedShipment.version,
        cancelReason.trim(),
      );
      setNotice(`Đã hủy vận đơn ${cancelled.tracking_code} và trả chỗ.`);
      await loadAll();
      await loadCarriersFor(handoverDueLocal);
    } catch (err) {
      setError(errorText(err, "Không thể hủy vận đơn nháp."));
    } finally {
      setBusy(false);
    }
  }

  function buildActualLines() {
    if (!selectedShipment) return [];
    return selectedShipment.lines.map((line) => ({
      allocation_item_id: line.allocation_item_id,
      actual_quantity: Number(actualQuantities[line.allocation_item_id] ?? "0"),
    }));
  }

  async function handleHandover() {
    if (!selectedShipment) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const handed = await carrierShipmentApi.handover(selectedShipment.id, {
        expected_version: selectedShipment.version,
        lines: buildActualLines(),
        evidence: evidence.trim(),
      });
      setNotice(`Đã xác nhận bàn giao nguyên lô ${handed.tracking_code}.`);
      await loadAll();
    } catch (err) {
      setError(errorText(err, "Không thể xác nhận bàn giao."));
    } finally {
      setBusy(false);
    }
  }

  async function handleRejectHandover() {
    if (!selectedShipment) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const kept = await carrierShipmentApi.rejectHandover(
        selectedShipment.id,
        {
          expected_version: selectedShipment.version,
          reason: rejectReason.trim(),
          lines: buildActualLines(),
        },
      );
      setNotice(
        `Đã ghi nhận sai lệch cho ${kept.tracking_code}; lô vẫn ở trạng thái Nháp tại kho xuất.`,
      );
      await loadDetail(kept.id);
    } catch (err) {
      setError(errorText(err, "Không thể ghi nhận sai lệch bàn giao."));
    } finally {
      setBusy(false);
    }
  }

  if (loading && shipments.length === 0 && allocations.length === 0) {
    return (
      <section className="ops-card" role="status">
        Đang tải danh sách lô xuất và vận đơn Carrier…
      </section>
    );
  }

  return (
    <div className="carrier-handover-panel">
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
            <h2>
              Tạo vận đơn nháp (UC-033){" "}
              <StatusBadge tone="info" label="Vận chuyển giả lập" />
            </h2>
            <p className="ops-card__desc">
              Chọn lô đã xuất kho, đối tác còn chỗ theo ngày Việt Nam và hạn bàn
              giao để giữ chỗ ngay khi tạo nháp.
            </p>
          </div>
        </div>
        <form onSubmit={(event) => void handleCreateShipment(event)}>
          <div className="ops-grid ops-grid--2">
            <label>
              Lô đã xuất kho (ISSUED)
              <select
                aria-label="Lô đã xuất kho"
                value={allocationId}
                onChange={(event) => setAllocationId(event.target.value)}
                required
              >
                <option value="">-- Chọn lô --</option>
                {allocations.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.order_code} · {item.warehouse_code} (
                    {item.lines.length} mặt hàng)
                  </option>
                ))}
              </select>
            </label>
            <label>
              Hạn bàn giao (giờ Việt Nam)
              <input
                aria-label="Hạn bàn giao"
                type="datetime-local"
                value={handoverDueLocal}
                onChange={(event) => setHandoverDueLocal(event.target.value)}
                required
              />
            </label>
            <label>
              Đối tác vận chuyển ({carrierMeta.businessDate || "—"})
              <select
                aria-label="Đối tác vận chuyển"
                value={carrierId}
                onChange={(event) => setCarrierId(event.target.value)}
                required
              >
                <option value="">-- Chọn đối tác --</option>
                {carriers.map((carrier) => (
                  <option
                    key={carrier.id}
                    value={carrier.id}
                    disabled={!carrier.eligible}
                  >
                    {carrier.code} · {carrier.name} (
                    {carrier.daily_lot_limit === null
                      ? "Chưa cấu hình"
                      : `${carrier.committed_count}/${carrier.daily_lot_limit}, còn ${carrier.remaining_capacity}`}
                    )
                    {carrier.exclusion_reasons.length > 0
                      ? ` — ${carrier.exclusion_reasons
                          .map((r) => EXCLUSION_LABELS[r] ?? r)
                          .join(", ")}`
                      : ""}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Ghi chú giao nhận
              <input
                aria-label="Ghi chú giao nhận"
                placeholder="Tùy chọn (tối đa 500 ký tự)"
                value={deliveryNote}
                onChange={(event) => setDeliveryNote(event.target.value)}
                maxLength={500}
              />
            </label>
          </div>
          {carrierMeta.overallReason === "NO_ELIGIBLE_CARRIER" && (
            <p className="form-error">
              Không có đối tác nào đủ điều kiện nhận lô trong ngày đã chọn.
            </p>
          )}
          <div className="ops-card__footer">
            <div className="ops-card__footer-end">
              <button
                className="primary-button compact"
                type="submit"
                disabled={busy || !allocationId || !carrierId}
              >
                Tạo vận đơn nháp
              </button>
            </div>
          </div>
        </form>
      </section>

      <section className="ops-card">
        <div className="ops-card__header">
          <div>
            <h2>Danh sách vận đơn & bàn giao nguyên lô (UC-034)</h2>
            <p className="ops-card__desc">
              Chỉ xác nhận bàn giao khi số lượng thực nhận từng dòng khớp 100%
              phiếu xuất.
            </p>
          </div>
        </div>
        <div className="ops-grid">
          <label>
            Tìm mã vận đơn / đơn / đối tác
            <input
              aria-label="Tìm vận đơn"
              placeholder="Ví dụ: DEMO-, DH-, GHN"
              value={searchQ}
              onChange={(event) => setSearchQ(event.target.value)}
            />
          </label>
          <label>
            Trạng thái
            <select
              aria-label="Lọc trạng thái vận đơn"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="">Tất cả</option>
              <option value="DRAFT">Nháp</option>
              <option value="HANDED_OVER">Đã bàn giao</option>
              <option value="RESULT_RECORDED">Đã có kết quả</option>
              <option value="CANCELLED">Đã hủy</option>
            </select>
          </label>
          <label>
            Quá hạn bàn giao
            <select
              aria-label="Lọc quá hạn bàn giao"
              value={overdueFilter}
              onChange={(event) => setOverdueFilter(event.target.value)}
            >
              <option value="">Tất cả</option>
              <option value="true">Chỉ quá hạn</option>
              <option value="false">Chưa quá hạn</option>
            </select>
          </label>
        </div>

        <div className="ops-grid ops-grid--2">
          <div>
            {shipments.length === 0 ? (
              <EmptyState
                title="Chưa có vận đơn Carrier"
                description="Tạo vận đơn nháp từ lô đã xuất kho ở biểu mẫu phía trên."
              />
            ) : (
              <div className="transport-trip-list">
                {shipments.map((shipment) => (
                  <button
                    key={shipment.id}
                    type="button"
                    className={`transport-trip-card${
                      shipment.id === selectedId ? " active" : ""
                    }`}
                    onClick={() => {
                      setSelectedId(shipment.id);
                      void loadDetail(shipment.id);
                    }}
                  >
                    <span>
                      <strong>{shipment.tracking_code}</strong>
                      <small>
                        {shipment.order_code} · {shipment.warehouse_code} →{" "}
                        {shipment.carrier_code}
                      </small>
                    </span>
                    <span>
                      <StatusBadge
                        status={shipment.status}
                        label={
                          SHIPMENT_STATUS_LABELS[shipment.status] ??
                          shipment.status
                        }
                      />
                      {shipment.handover_overdue && (
                        <StatusBadge tone="danger" label="Quá hạn bàn giao" />
                      )}
                      <small>{displayTime(shipment.handover_due_at)}</small>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            {!selectedShipment ? (
              <EmptyState
                title="Chưa chọn vận đơn"
                description="Chọn một vận đơn ở danh sách bên trái để xem dòng hàng, chỉnh nháp hoặc bàn giao."
              />
            ) : (
              <div className="ops-card">
                <div className="ops-card__header">
                  <div>
                    <h3>
                      {selectedShipment.tracking_code}{" "}
                      <StatusBadge tone="info" label="Vận chuyển giả lập" />
                    </h3>
                    <p className="ops-card__desc">
                      Đơn {selectedShipment.order_code} · Kho{" "}
                      {selectedShipment.warehouse_code} · Đối tác{" "}
                      {selectedShipment.carrier_code} (
                      {selectedShipment.carrier_name}) · Phiên bản{" "}
                      {selectedShipment.version}
                    </p>
                  </div>
                  <StatusBadge
                    status={selectedShipment.status}
                    label={
                      SHIPMENT_STATUS_LABELS[selectedShipment.status] ??
                      selectedShipment.status
                    }
                  />
                </div>

                <p className="ops-card__desc">
                  Hạn bàn giao: {displayTime(selectedShipment.handover_due_at)}{" "}
                  · Hạn giao đủ đơn:{" "}
                  {displayTime(selectedShipment.order_expected_delivery_at)} ·
                  Bàn giao thực tế:{" "}
                  {displayTime(selectedShipment.handed_over_at)}
                </p>

                <div className="table-scroll">
                  <table className="management-table">
                    <thead>
                      <tr>
                        <th scope="col">Mặt hàng</th>
                        <th scope="col" className="num-col">
                          SL xuất kho
                        </th>
                        {selectedShipment.status === "DRAFT" && (
                          <th scope="col" className="num-col">
                            SL thực nhận
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {selectedShipment.lines.map((line) => (
                        <tr key={line.allocation_item_id}>
                          <td>
                            <strong>{line.product_code}</strong> ·{" "}
                            {line.product_name} ({line.unit})
                          </td>
                          <td className="num-col">{line.quantity}</td>
                          {selectedShipment.status === "DRAFT" && (
                            <td className="num-col">
                              <input
                                aria-label={`Số lượng thực nhận ${line.product_code}`}
                                type="number"
                                min={0}
                                value={
                                  actualQuantities[line.allocation_item_id] ??
                                  ""
                                }
                                onChange={(event) =>
                                  setActualQuantities((prev) => ({
                                    ...prev,
                                    [line.allocation_item_id]:
                                      event.target.value,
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

                {selectedShipment.status === "DRAFT" && (
                  <>
                    <div className="ops-grid ops-grid--2">
                      <label>
                        Chứng cứ bàn giao
                        <input
                          aria-label="Chứng cứ bàn giao"
                          placeholder="Ví dụ: Biên bản bàn giao #BB-01"
                          value={evidence}
                          onChange={(event) => setEvidence(event.target.value)}
                          maxLength={500}
                        />
                      </label>
                      <div className="ops-card__footer-end">
                        <button
                          className="primary-button compact"
                          type="button"
                          disabled={busy || !evidence.trim()}
                          onClick={() => void handleHandover()}
                        >
                          Xác nhận bàn giao nguyên lô
                        </button>
                      </div>
                    </div>

                    <div className="exception-panel">
                      <div className="exception-panel__head">
                        <strong>Ghi nhận sai lệch / từ chối bàn giao</strong>
                        <p>
                          Nếu kiểm đếm không khớp phiếu xuất, giữ vận đơn ở
                          trạng thái Nháp và lưu lý do tại kho xuất.
                        </p>
                      </div>
                      <div className="ops-grid ops-grid--2">
                        <label>
                          Lý do sai lệch / từ chối
                          <input
                            aria-label="Lý do sai lệch"
                            placeholder="Ví dụ: Thiếu 1 kiện so với phiếu xuất"
                            value={rejectReason}
                            onChange={(event) =>
                              setRejectReason(event.target.value)
                            }
                            maxLength={500}
                          />
                        </label>
                        <div className="exception-panel__actions">
                          <button
                            className="secondary-button"
                            type="button"
                            disabled={busy || !rejectReason.trim()}
                            onClick={() => void handleRejectHandover()}
                          >
                            Ghi nhận sai lệch / từ chối
                          </button>
                        </div>
                      </div>
                    </div>

                    <form onSubmit={(event) => void handleUpdateDraft(event)}>
                      <h4>Chỉnh sửa / Đổi chỗ vận đơn nháp</h4>
                      <div className="ops-grid ops-grid--2">
                        <label>
                          Đổi đối tác
                          <select
                            aria-label="Đổi đối tác vận đơn"
                            value={editCarrierId}
                            onChange={(event) =>
                              setEditCarrierId(event.target.value)
                            }
                          >
                            {carriers.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.code} · {c.name}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Đổi hạn bàn giao (giờ VN)
                          <input
                            aria-label="Đổi hạn bàn giao"
                            type="datetime-local"
                            value={editDueLocal}
                            onChange={(event) =>
                              setEditDueLocal(event.target.value)
                            }
                          />
                        </label>
                        <label>
                          Ghi chú mới
                          <input
                            aria-label="Ghi chú cập nhật"
                            value={editNote}
                            onChange={(event) =>
                              setEditNote(event.target.value)
                            }
                            maxLength={500}
                          />
                        </label>
                        <label>
                          Lý do đổi đối tác/hạn
                          <input
                            aria-label="Lý do cập nhật vận đơn"
                            placeholder="Bắt buộc nếu đổi đối tác hoặc hạn"
                            value={editReason}
                            onChange={(event) =>
                              setEditReason(event.target.value)
                            }
                            maxLength={500}
                          />
                        </label>
                      </div>
                      <div className="ops-card__footer">
                        <button
                          className="secondary-button"
                          type="submit"
                          disabled={busy}
                        >
                          Lưu thay đổi nháp
                        </button>
                      </div>
                    </form>

                    <div className="exception-panel">
                      <div className="ops-grid ops-grid--2">
                        <label>
                          Lý do hủy nháp
                          <input
                            aria-label="Lý do hủy vận đơn"
                            placeholder="Ghi rõ lý do hủy để trả chỗ"
                            value={cancelReason}
                            onChange={(event) =>
                              setCancelReason(event.target.value)
                            }
                            maxLength={500}
                          />
                        </label>
                        <div className="exception-panel__actions">
                          <button
                            className="danger-button"
                            type="button"
                            disabled={busy || !cancelReason.trim()}
                            onClick={() => void handleCancelDraft()}
                          >
                            Hủy vận đơn nháp
                          </button>
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {selectedShipment.audit && selectedShipment.audit.length > 0 && (
                  <div className="ops-card__body">
                    <h4>Lịch sử thao tác vận đơn</h4>
                    <ul>
                      {selectedShipment.audit.map((entry, idx) => (
                        <li key={`${entry.action}-${entry.created_at}-${idx}`}>
                          <strong>{entry.action}</strong> ·{" "}
                          {displayTime(entry.created_at)}
                          {entry.reason ? ` — ${entry.reason}` : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
