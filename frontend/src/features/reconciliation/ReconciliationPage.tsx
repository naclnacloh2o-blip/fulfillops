import React, { useCallback, useEffect, useState, type FormEvent } from "react";
import type { Role } from "../auth/auth-api";
import { catalogApi, type Warehouse } from "../catalog/catalog-api";
import { ordersApi } from "../orders/orders-api";
import type { CarrierShipment } from "../transport/carrier-shipment-api";
import { ApiError } from "../../shared/api/client";
import { EmptyState, OUTCOME_LABELS, StatusBadge } from "../../shared/ui/ops-ui";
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

export function ReconciliationPage({ role }: { role: Role }) {
  const [returns, setReturns] = useState<EligibleReturn[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [orderId, setOrderId] = useState("");
  const [order, setOrder] = useState<ReconciliationOrder | null>(null);
  const [warehouseId, setWarehouseId] = useState("");
  const [supplement, setSupplement] = useState<Record<string, string>>({});
  const [reason, setReason] = useState("");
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

  useEffect(() => {
    if (role !== "COORDINATOR") return;
    void catalogApi
      .listWarehouses({ page: 1, page_size: 100 })
      .then((result) => {
        const active = result.items.filter((warehouse) => warehouse.active);
        setWarehouses(active);
        setWarehouseId((current) => current || active[0]?.id || "");
      })
      .catch((err) => setError(errorText(err, "Không thể tải danh sách kho.")));
  }, [role]);

  async function loadOrder(event: FormEvent) {
    event.preventDefault();
    setError("");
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
    }
  }

  async function submitSupplement(event: FormEvent) {
    event.preventDefault();
    if (!order) return;
    const lines = order.items
      .map((item) => ({ order_item_id: item.order_item_id, quantity: Number(supplement[item.order_item_id] ?? "0") }))
      .filter((line) => line.quantity > 0);
    setBusy(true);
    setError("");
    try {
      await reconciliationApi.supplement(order.order_id, { warehouse_id: warehouseId.trim(), lines, reason: reason.trim() });
      setNotice("Đã giữ tồn và tạo nhiệm vụ cho lô giao bổ sung.");
      setOrder(await reconciliationApi.order(order.order_id));
      setSupplement({});
      setReason("");
    } catch (err) {
      setError(errorText(err, "Không thể tạo lô giao bổ sung."));
    } finally {
      setBusy(false);
    }
  }

  async function closeShort() {
    if (!order) return;
    setBusy(true);
    setError("");
    try {
      setOrder(await reconciliationApi.closeShort(order.order_id, reason.trim()));
      setNotice("Đã đóng đơn giao thiếu sau khi đối soát hoàn tất.");
    } catch (err) {
      setError(errorText(err, "Chưa thể đóng đơn giao thiếu."));
    } finally {
      setBusy(false);
    }
  }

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
    setBusy(true);
    setError("");
    try {
      await reconciliationApi.recordReturn({ delivery_attempt_id: attempt.delivery_attempt_id, lines });
      setNotice("Đã xác nhận hàng hoàn. Chỉ hàng tốt được cộng lại tồn kho.");
      await loadReturns();
    } catch (err) {
      setError(errorText(err, "Không thể xác nhận hàng hoàn."));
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
                return <tr key={line.allocation_item_id}><td><strong>{line.product_code}</strong><br /><small>{line.product_name}</small></td><td>{line.outstanding_quantity}</td><td><input aria-label={`Hàng tốt ${line.product_code}`} type="number" min={0} max={line.outstanding_quantity} value={value.good} onChange={(e) => update("good", e.target.value)} /></td><td><input aria-label={`Hàng hỏng ${line.product_code}`} type="number" min={0} max={line.outstanding_quantity} value={value.damaged} onChange={(e) => update("damaged", e.target.value)} /></td><td><input aria-label={`Lý do hỏng ${line.product_code}`} maxLength={500} disabled={Number(value.damaged) === 0} value={value.reason} onChange={(e) => update("reason", e.target.value)} /></td></tr>;
              })}
            </tbody></table></div>
            <div className="ops-card__footer ops-card__footer-end"><button className="primary-button compact" disabled={busy} onClick={() => void receive(attempt)}>Xác nhận thực nhận</button></div>
          </article>
        ))
      ) : (
        <>
          <form className="management-form" onSubmit={(event) => void loadOrder(event)}>
            <label htmlFor="reconciliation-order-id">Mã đơn hàng hoặc ID</label>
            <input id="reconciliation-order-id" placeholder="Ví dụ: dh-2026-001" value={orderId} onChange={(event) => setOrderId(event.target.value)} required />
            <button className="secondary-button">Tải đối soát</button>
          </form>
          {order && (
            <article className="ops-card">
              <div className="ops-card__header"><div><h3>{order.order_code}</h3><p className="ops-card__desc">Số đã giao, số còn thiếu và lô đang xử lý theo từng mặt hàng</p></div><StatusBadge status={order.fulfillment_outcome} label={OUTCOME_LABELS[order.fulfillment_outcome] ?? order.fulfillment_outcome} /></div>
              <div className="table-scroll"><table className="management-table"><thead><tr><th>Sản phẩm</th><th>Đặt</th><th>Đã giao</th><th>Còn thiếu</th><th>Đang xử lý</th><th>Có thể giao bổ sung</th></tr></thead><tbody>{order.items.map((item) => <tr key={item.order_item_id}><td><strong>{item.product_code}</strong><br /><small>{item.product_name}</small></td><td>{item.ordered_quantity}</td><td>{item.delivered_quantity}</td><td>{item.missing_quantity}</td><td>{item.supplemental_in_process_quantity}</td><td>{item.supplemental_available_quantity}</td></tr>)}</tbody></table></div>
              <details>
                <summary>Chi tiết từng lô ({order.lots.length})</summary>
                {order.lots.map((lot) => (
                  <section key={lot.allocation_id} className="table-scroll">
                    <p className="ops-card__desc">
                      <strong>{lot.warehouse_code}</strong> · {lot.status}
                      {lot.origin_allocation_id ? " · lô giao bổ sung" : " · lô gốc"}
                    </p>
                    <table className="management-table">
                      <thead><tr><th>Sản phẩm</th><th>Giữ tại kho</th><th>Đang vận chuyển</th><th>Khách nhận</th><th>Hoàn tốt</th><th>Hoàn hỏng</th><th>Ngoài kho</th></tr></thead>
                      <tbody>{lot.lines.map((line) => (
                        <tr key={line.allocation_item_id}>
                          <td>{line.product_code}</td>
                          <td>{line.warehouse_held_quantity}</td>
                          <td>{line.in_transit_quantity}</td>
                          <td>{line.delivered_quantity}</td>
                          <td>{line.returned_eligible_quantity}</td>
                          <td>{line.returned_damaged_quantity}</td>
                          <td>{line.outside_warehouse_quantity}</td>
                        </tr>
                      ))}</tbody>
                    </table>
                  </section>
                ))}
              </details>
              {order.fulfillment_outcome === "OPEN" && (
                <form className="management-form" onSubmit={(event) => void submitSupplement(event)}>
                  <h3>Tạo lô giao bổ sung</h3>
                  <label htmlFor="supplement-warehouse">Kho thực hiện</label>
                  <select id="supplement-warehouse" value={warehouseId} onChange={(event) => setWarehouseId(event.target.value)} required>
                    <option value="">Chọn kho đang hoạt động</option>
                    {warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.warehouse_code} · {warehouse.name}</option>)}
                  </select>
                  {order.items.filter((item) => item.supplemental_available_quantity > 0).map((item) => <label key={item.order_item_id}>{item.product_code} · tối đa {item.supplemental_available_quantity}<input aria-label={`Giao bổ sung ${item.product_code}`} type="number" min={0} max={item.supplemental_available_quantity} value={supplement[item.order_item_id] ?? "0"} onChange={(event) => setSupplement((current) => ({ ...current, [item.order_item_id]: event.target.value }))} /></label>)}
                  <label htmlFor="reconciliation-reason">Lý do quyết định</label><input id="reconciliation-reason" maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} required />
                  <div className="ops-card__footer"><button className="primary-button compact" disabled={busy}>Giữ hàng giao bổ sung</button><button className="danger-button" type="button" disabled={busy || !reason.trim()} onClick={() => void closeShort()}>Đóng đơn giao thiếu</button></div>
                </form>
              )}
            </article>
          )}
        </>
      )}
    </section>
  );
}
