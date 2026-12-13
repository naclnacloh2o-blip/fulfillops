import React, { useCallback, useEffect, useState, type FormEvent } from "react";
import type { Role } from "../auth/auth-api";
import { ordersApi } from "../orders/orders-api";
import type { CarrierShipment } from "../transport/carrier-shipment-api";
import { ApiError } from "../../shared/api/client";
import { EmptyState, LOT_STATUS_LABELS, OUTCOME_LABELS, StatusBadge } from "../../shared/ui/ops-ui";
import {
  reconciliationApi,
  type EligibleReturn,
  type ReconciliationOrder,
} from "./reconciliation-api";

function errorText(error: unknown, fallback: string) {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : fallback;
}

export function DeliveryResultForm({
  shipment,
  onRecorded,
}: {
  shipment: CarrierShipment;
  onRecorded?: () => void | Promise<void>;
}) {
  const [quantities, setQuantities] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      shipment.lines.map((line) => [line.allocation_item_id, String(line.quantity)]),
    ),
  );
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await reconciliationApi.recordResult(
        shipment.id,
        shipment.lines.map((line) => {
          const delivered = Number(quantities[line.allocation_item_id] ?? "0");
          return {
            allocation_item_id: line.allocation_item_id,
            delivered_quantity: delivered,
            ...(delivered < line.quantity
              ? { reason: reasons[line.allocation_item_id]?.trim() }
              : {}),
          };
        }),
      );
      setNotice(`Đã ghi kết quả ${OUTCOME_LABELS[result.outcome] ?? result.outcome}.`);
      await onRecorded?.();
    } catch (err) {
      setError(errorText(err, "Không thể ghi kết quả giao hàng."));
    } finally {
      setBusy(false);
    }
  }

  if (shipment.status !== "HANDED_OVER") return null;
  return (
    <form className="management-form" onSubmit={(event) => void submit(event)}>
      <h3>Ghi kết quả giao hàng</h3>
      <div className="table-scroll">
        <table className="management-table">
          <thead>
            <tr><th>Sản phẩm</th><th>Đã bàn giao</th><th>Khách nhận</th><th>Lý do phần chưa giao</th></tr>
          </thead>
          <tbody>
            {shipment.lines.map((line) => {
              const delivered = Number(quantities[line.allocation_item_id] ?? "0");
              return (
                <tr key={line.allocation_item_id}>
                  <td><strong>{line.product_code}</strong><br /><small>{line.product_name}</small></td>
                  <td>{line.quantity}</td>
                  <td>
                    <input
                      aria-label={`Số khách nhận ${line.product_code}`}
                      type="number"
                      min={0}
                      max={line.quantity}
                      required
                      value={quantities[line.allocation_item_id] ?? ""}
                      onChange={(event) => setQuantities((current) => ({ ...current, [line.allocation_item_id]: event.target.value }))}
                    />
                  </td>
                  <td>
                    <input
                      aria-label={`Lý do chưa giao ${line.product_code}`}
                      maxLength={500}
                      required={delivered < line.quantity}
                      disabled={delivered >= line.quantity}
                      value={reasons[line.allocation_item_id] ?? ""}
                      onChange={(event) => setReasons((current) => ({ ...current, [line.allocation_item_id]: event.target.value }))}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {error && <div className="form-error" role="alert">{error}</div>}
      {notice && <div className="notice" role="status">{notice}</div>}
      <button className="primary-button compact" disabled={busy}>
        {busy ? "Đang lưu…" : "Xác nhận kết quả"}
      </button>
    </form>
  );
}

function lotLabel(lot: ReconciliationOrder["lots"][number]) {
  return lot.shipment?.tracking_code ?? `Lô ${lot.allocation_id.slice(-8)}`;
}

export function ReconciliationPage({ role }: { role: Role }) {
  const [returns, setReturns] = useState<EligibleReturn[]>([]);
  const [orderId, setOrderId] = useState("");
  const [order, setOrder] = useState<ReconciliationOrder | null>(null);
  const [supplement, setSupplement] = useState<Record<string, string>>({});
  const [supplementReason, setSupplementReason] = useState("");
  const [closeReason, setCloseReason] = useState("");
  const [cancelReasons, setCancelReasons] = useState<Record<string, string>>({});
  const [losses, setLosses] = useState<Record<string, { quantity: string; reason: string; evidence: string }>>({});
  const [pendingReturn, setPendingReturn] = useState<{ attemptId: string; key: string } | null>(null);
  const [returnValues, setReturnValues] = useState<Record<string, { good: string; damaged: string; reason: string }>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadReturns = useCallback(async () => {
    if (role !== "WAREHOUSE_STAFF") return;
    setReturns((await reconciliationApi.eligibleReturns()).items);
  }, [role]);

  useEffect(() => {
    void loadReturns().catch((err) => setError(errorText(err, "Không thể tải hàng hoàn.")));
  }, [loadReturns]);

  async function loadOrder(event: FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    setOrder(null);
    setBusy(true);
    setSupplement({});
    setSupplementReason("");
    setCloseReason("");
    setCancelReasons({});
    setLosses({});
    try {
      const query = orderId.trim();
      let resolvedId: string | undefined;
      if (/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(query)) {
        resolvedId = query;
      } else {
        const result = await ordersApi.listOrders({
              page: 1,
              page_size: 20,
              status: "CONFIRMED",
              q: query,
            });
        resolvedId = result.items.find(
            (candidate) =>
              candidate.order_code.toLocaleLowerCase("vi") ===
              query.toLocaleLowerCase("vi"),
          )?.id ?? (result.items.length === 1 ? result.items[0].id : undefined);
      }
      if (!resolvedId)
        throw new Error("Không tìm thấy đơn đã xác nhận theo mã đã nhập.");
      setOrder(await reconciliationApi.order(resolvedId));
    } catch (err) {
      setError(errorText(err, "Không thể tải đối soát đơn hàng."));
    } finally {
      setBusy(false);
    }
  }

  async function submitSupplement(event: FormEvent) {
    event.preventDefault();
    if (!order) return;
    if (!originLot) return;
    const lines = order.items
      .map((item) => ({ order_item_id: item.order_item_id, quantity: Number(supplement[item.order_item_id] ?? "0") }))
      .filter((line) => line.quantity > 0);
    setBusy(true);
    setError("");
    try {
      await reconciliationApi.supplement(order.order_id, { warehouse_id: originLot.warehouse_id, lines, reason: supplementReason.trim() });
      setNotice("Đã giữ tồn và tạo nhiệm vụ cho lô giao bổ sung.");
      setOrder(await reconciliationApi.order(order.order_id));
      setSupplement({});
      setSupplementReason("");
    } catch (err) {
      setError(errorText(err, "Không thể tạo lô giao bổ sung."));
    } finally {
      setBusy(false);
    }
  }

  async function cancelSupplement(allocationId: string) {
    if (!order) return;
    setBusy(true);
    setError("");
    try {
      setOrder(await reconciliationApi.cancelSupplement(
        order.order_id,
        allocationId,
        cancelReasons[allocationId]?.trim() ?? "",
      ));
      setNotice("Đã hủy lô giao bổ sung và nhả hàng đã giữ.");
      setCancelReasons((current) => ({ ...current, [allocationId]: "" }));
    } catch (err) {
      setError(errorText(err, "Không thể hủy lô giao bổ sung."));
    } finally {
      setBusy(false);
    }
  }

  async function closeShort() {
    if (!order) return;
    const declaredLosses = lossLines.map((line) => {
        const value = losses[line.allocation_item_id] ?? { quantity: "", reason: "", evidence: "" };
        return {
          allocation_item_id: line.allocation_item_id,
          quantity: Number(value.quantity),
          reason: value.reason.trim(),
          evidence: value.evidence.trim(),
        };
      });
    setBusy(true);
    setError("");
    try {
      setOrder(await reconciliationApi.closeShort(order.order_id, {
        reason: closeReason.trim(),
        ...(declaredLosses.length > 0 ? { losses: declaredLosses } : {}),
      }));
      setNotice("Đã đóng đơn giao thiếu sau khi đối soát hoàn tất.");
      setCloseReason("");
      setLosses({});
    } catch (err) {
      setError(errorText(err, "Chưa thể đóng đơn giao thiếu."));
    } finally {
      setBusy(false);
    }
  }

  const originLot = order?.lots.find((lot) => lot.origin_allocation_id === null);
  const waitingForResult = !originLot || originLot.lines.some(
    (line) => line.warehouse_held_quantity > 0 || line.in_transit_quantity > 0,
  );
  const hasPendingSupplement = order?.items.some((item) => item.supplemental_in_process_quantity > 0);
  const canAddLot = order?.items.some((item) => item.supplemental_available_quantity > 0);
  const lossLines = order?.lots.flatMap((lot) =>
    lot.lines
      .filter((line) => line.outside_warehouse_quantity > 0)
      .map((line) => ({ ...line, warehouse_code: lot.warehouse_code, lotLabel: lotLabel(lot) })),
  ) ?? [];
  const hasOutsideWarehouse = lossLines.length > 0;
  const lossesComplete = lossLines.every((line) => {
    const value = losses[line.allocation_item_id];
    return Number(value?.quantity) === line.outside_warehouse_quantity &&
      Boolean(value?.reason.trim()) && Boolean(value?.evidence.trim());
  });

  async function receive(attempt: EligibleReturn) {
    const lines = attempt.lines
      .map((line) => {
        const value = returnValues[line.allocation_item_id] ?? { good: "0", damaged: "0", reason: "" };
        return {
          allocation_item_id: line.allocation_item_id,
          eligible_quantity: Number(value.good),
          damaged_quantity: Number(value.damaged),
          ...(Number(value.damaged) > 0 ? { damage_reason: value.reason.trim() } : {}),
        };
      })
      .filter((line) => line.eligible_quantity + line.damaged_quantity > 0);
    if (!lines.length) {
      setError("Hãy nhập số lượng thực nhận.");
      return;
    }
    const key = pendingReturn?.key ?? crypto.randomUUID();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const receipt = await reconciliationApi.recordReturn({ delivery_attempt_id: attempt.delivery_attempt_id, lines }, key);
      setPendingReturn(null);
      setReturnValues((current) => {
        const next = { ...current };
        for (const line of lines) delete next[line.allocation_item_id];
        return next;
      });
      const summary = lines.map((line) => {
        const code = attempt.lines.find((item) => item.allocation_item_id === line.allocation_item_id)?.product_code;
        const { eligible_quantity: good, damaged_quantity: damaged } = line;
        return `${code} thực nhận ${good + damaged}, ${good} tốt nhập kho, ${damaged} hỏng${damaged ? ` (${line.damage_reason})` : ""}`;
      });
      setNotice(`Đã xác nhận phiếu ${receipt.return_receipt_id.slice(0, 8)} · ${summary.join(" · ")}`);
      setReturns((current) => current.filter((item) => item.delivery_attempt_id !== attempt.delivery_attempt_id));
      await loadReturns().catch(() => setError("Đã lưu phiếu. Tải lại trang để cập nhật danh sách hàng hoàn."));
    } catch (err) {
      if (err instanceof ApiError && err.status >= 400 && err.status < 500 && err.status !== 408) {
        setPendingReturn(null);
        setError(err.message);
      } else {
        setPendingReturn({ attemptId: attempt.delivery_attempt_id, key });
        setError("Chưa rõ phiếu đã được lưu hay chưa. Bấm xác nhận lại để kiểm tra cùng phiếu, tránh nhập trùng.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="management-card">
      <h2>{role === "WAREHOUSE_STAFF" ? "Thực nhận hàng hoàn" : "Đối soát và kết thúc đơn"}</h2>
      {error && <div className="form-error" role="alert">{error}</div>}
      {notice && <div className="notice" role="status">{notice}</div>}

      {role === "WAREHOUSE_STAFF" ? (
        returns.length === 0 ? (
          <EmptyState title="Không có hàng hoàn chờ nhận" description="Các lô giao thiếu tại kho của bạn sẽ xuất hiện tại đây." compact />
        ) : returns.map((attempt) => (
          <article className="ops-card" key={attempt.delivery_attempt_id}>
            <div className="ops-card__header"><div><h3>{attempt.order_code}</h3><p className="ops-card__desc">{attempt.tracking_code ?? "Vận đơn"} · {attempt.warehouse_code}</p></div></div>
            <div className="table-scroll"><table className="management-table"><thead><tr><th>Sản phẩm</th><th>Ngoài kho</th><th>Hàng tốt</th><th>Hàng hỏng</th><th>Lý do hỏng</th></tr></thead><tbody>
              {attempt.lines.map((line) => {
                const value = returnValues[line.allocation_item_id] ?? { good: "0", damaged: "0", reason: "" };
                const update = (field: "good" | "damaged" | "reason", next: string) => setReturnValues((current) => ({ ...current, [line.allocation_item_id]: { ...value, [field]: next } }));
                return <tr key={line.allocation_item_id}><td><strong>{line.product_code}</strong><br /><small>{line.product_name}</small></td><td>{line.outstanding_quantity}</td><td><input disabled={busy || pendingReturn?.attemptId === attempt.delivery_attempt_id} aria-label={`Hàng tốt ${line.product_code}`} type="number" min={0} max={line.outstanding_quantity} value={value.good} onChange={(e) => update("good", e.target.value)} /></td><td><input disabled={busy || pendingReturn?.attemptId === attempt.delivery_attempt_id} aria-label={`Hàng hỏng ${line.product_code}`} type="number" min={0} max={line.outstanding_quantity} value={value.damaged} onChange={(e) => update("damaged", e.target.value)} /></td><td><input aria-label={`Lý do hỏng ${line.product_code}`} maxLength={500} disabled={busy || pendingReturn?.attemptId === attempt.delivery_attempt_id || Number(value.damaged) === 0} value={value.reason} onChange={(e) => update("reason", e.target.value)} /></td></tr>;
              })}
            </tbody></table></div>
            <div className="ops-card__footer ops-card__footer-end"><button className="primary-button compact" disabled={busy || (pendingReturn !== null && pendingReturn.attemptId !== attempt.delivery_attempt_id)} onClick={() => void receive(attempt)}>Xác nhận thực nhận</button></div>
          </article>
        ))
      ) : (
        <>
          <form className="management-form" onSubmit={(event) => void loadOrder(event)}>
            <label htmlFor="reconciliation-order-id">Mã đơn hàng hoặc ID</label>
            <input id="reconciliation-order-id" placeholder="Ví dụ: dh-2026-001" value={orderId} onChange={(event) => setOrderId(event.target.value)} required />
            <button className="secondary-button" disabled={busy}>Tải đối soát</button>
          </form>
          {order && (
            <article className="ops-card">
              <div className="ops-card__header"><div><h3>{order.order_code}</h3><p className="ops-card__desc">Số đã giao, số còn thiếu và lô đang xử lý theo từng mặt hàng</p></div><StatusBadge status={order.fulfillment_outcome} label={OUTCOME_LABELS[order.fulfillment_outcome] ?? order.fulfillment_outcome} /></div>
              <div className="table-scroll"><table className="management-table"><thead><tr><th>Sản phẩm</th><th>Đặt</th><th>Đã giao</th><th>Còn thiếu</th><th>Đang xử lý</th><th>Giới hạn giao bù</th></tr></thead><tbody>{order.items.map((item) => <tr key={item.order_item_id}><td><strong>{item.product_code}</strong><br /><small>{item.product_name}</small></td><td>{item.ordered_quantity}</td><td>{item.delivered_quantity}</td><td>{item.missing_quantity}</td><td>{item.supplemental_in_process_quantity}</td><td>{waitingForResult || hasOutsideWarehouse ? 0 : item.supplemental_available_quantity}</td></tr>)}</tbody></table></div>
              <details open={hasPendingSupplement || order.lots.some((lot) => lot.lines.some((line) => line.returned_damaged_quantity > 0))}>
                <summary>Chi tiết từng lô ({order.lots.length})</summary>
                {order.lots.map((lot) => (
                  <section key={lot.allocation_id} className="table-scroll">
                    <p className="ops-card__desc">
                      <strong>{lot.warehouse_code}</strong> · {LOT_STATUS_LABELS[lot.status] ?? lot.status}
                      {lot.origin_allocation_id ? " · lô giao bổ sung" : " · lô gốc"} · {lotLabel(lot)}
                    </p>
                    <table className="management-table">
                      <thead><tr><th>Sản phẩm</th><th>Giữ tại kho</th><th>Đang vận chuyển</th><th>Khách nhận</th><th>Tổng thực nhận hoàn</th><th>Hoàn tốt</th><th>Hoàn hỏng</th><th>Đã khai báo mất</th><th>Ngoài kho</th></tr></thead>
                      <tbody>{lot.lines.map((line) => (
                        <tr key={line.allocation_item_id}>
                          <td>{line.product_code}</td>
                          <td>{line.warehouse_held_quantity}</td>
                          <td>{line.in_transit_quantity}</td>
                          <td>{line.delivered_quantity}</td>
                          <td>{line.returned_total_quantity}</td>
                          <td>{line.returned_eligible_quantity}</td>
                          <td>{line.returned_damaged_quantity}</td>
                          <td>{line.lost_quantity}</td>
                          <td>{line.outside_warehouse_quantity}</td>
                        </tr>
                      ))}</tbody>
                    </table>
                    {lot.lines.map((line) => line.return_receipts?.filter((receipt) => receipt.damaged_quantity > 0).map((receipt) => (
                      <p key={receipt.return_receipt_id + line.allocation_item_id} className="notice">
                        <strong>{line.product_code} · {receipt.damaged_quantity} hỏng</strong> · {receipt.damage_reason}
                        {" · "}Phiếu {receipt.return_receipt_id.slice(0, 8)} · {new Date(receipt.confirmed_at).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}
                      </p>
                    )))}
                    {lot.origin_allocation_id && lot.status === "HELD" && (
                      <div className="ops-card__footer">
                        <input
                          aria-label={`Lý do hủy lô ${lot.allocation_id}`}
                          placeholder="Lý do khách không nhận bù"
                          maxLength={500}
                          value={cancelReasons[lot.allocation_id] ?? ""}
                          onChange={(event) => setCancelReasons((current) => ({ ...current, [lot.allocation_id]: event.target.value }))}
                        />
                        <button
                          className="danger-button"
                          type="button"
                          disabled={busy || !(cancelReasons[lot.allocation_id]?.trim())}
                          onClick={() => void cancelSupplement(lot.allocation_id)}
                        >
                          Hủy lần giao bù
                        </button>
                      </div>
                    )}
                  </section>
                ))}
              </details>
              {order.fulfillment_outcome === "OPEN" && waitingForResult && (
                <p>Chờ kết quả giao hàng lần đầu để đối soát.</p>
              )}
              {order.fulfillment_outcome === "OPEN" && !waitingForResult && canAddLot && (
                <form className="management-form" onSubmit={(event) => void submitSupplement(event)}>
                  <h3>Tạo lô giao bổ sung</h3>
                  <p className="ops-card__desc">
                    Kho thực hiện: <strong>{originLot?.warehouse_code ?? "Chưa xác định"}</strong>. Chỉ tạo sau khi kho đã nhận đủ phần hàng chưa giao của lần trước.
                  </p>
                  {order.items.filter((item) => item.supplemental_available_quantity > 0).map((item) => <label key={item.order_item_id}>{item.product_code} · tối đa {item.supplemental_available_quantity}<input aria-label={`Giao bổ sung ${item.product_code}`} type="number" min={0} max={item.supplemental_available_quantity} value={supplement[item.order_item_id] ?? "0"} onChange={(event) => setSupplement((current) => ({ ...current, [item.order_item_id]: event.target.value }))} /></label>)}
                  <label htmlFor="supplement-reason">Lý do giao bù</label><input id="supplement-reason" maxLength={500} value={supplementReason} onChange={(event) => setSupplementReason(event.target.value)} required />
                  {hasOutsideWarehouse && <div className="notice">Chưa thể giao bù vì còn hàng chưa về kho. Hãy xác nhận hàng hoàn trước.</div>}
                  <button className="primary-button compact" disabled={busy || hasOutsideWarehouse || !order.items.some((item) => Number(supplement[item.order_item_id]) > 0)}>Giữ hàng giao bổ sung</button>
                </form>
              )}
              {order.fulfillment_outcome === "OPEN" && !waitingForResult && !hasPendingSupplement && (
                <div className="management-form">
                  <h3>Đóng đơn giao thiếu</h3>
                  {lossLines.length > 0 && (
                    <>
                      <p className="ops-card__desc">Chỉ khai báo mất khi đối tác đã xác nhận và khách đồng ý dừng nhận. Nếu hàng đang về, hãy chờ kho xác nhận.</p>
                      {lossLines.map((line) => {
                        const value = losses[line.allocation_item_id] ?? { quantity: "", reason: "", evidence: "" };
                        const update = (field: "quantity" | "reason" | "evidence", next: string) => setLosses((current) => ({ ...current, [line.allocation_item_id]: { ...value, [field]: next } }));
                        return (
                          <fieldset key={line.allocation_item_id}>
                            <legend>{line.product_code} · {line.warehouse_code} · {line.lotLabel} · còn ngoài kho {line.outside_warehouse_quantity}</legend>
                            <label>Số lượng mất<input aria-label={`Số lượng mất ${line.product_code}`} type="number" min={1} max={line.outside_warehouse_quantity} value={value.quantity} onChange={(event) => update("quantity", event.target.value)} /></label>
                            <label>Lý do mất<input aria-label={`Lý do mất ${line.product_code}`} maxLength={500} value={value.reason} onChange={(event) => update("reason", event.target.value)} /></label>
                            <label>Mã hoặc liên kết chứng cứ<input aria-label={`Chứng cứ mất ${line.product_code}`} maxLength={500} value={value.evidence} onChange={(event) => update("evidence", event.target.value)} /></label>
                          </fieldset>
                        );
                      })}
                    </>
                  )}
                  <label htmlFor="close-short-reason">Lý do kết thúc đơn</label><input id="close-short-reason" maxLength={500} value={closeReason} onChange={(event) => setCloseReason(event.target.value)} required />
                  <button className="danger-button" type="button" disabled={busy || !closeReason.trim() || !lossesComplete} onClick={() => void closeShort()}>Đóng đơn giao thiếu</button>
                </div>
              )}
            </article>
          )}
        </>
      )}
    </section>
  );
}
