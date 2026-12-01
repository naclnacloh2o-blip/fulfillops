import { useState, type FormEvent } from "react";
import {
  isCoordinatorOrder,
  ordersApi,
  type CoordinatorOrderDetail,
  type OrderListItem,
} from "../orders/orders-api";
import { controlApi } from "./control-api";

export function CarrierRecovery() {
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<OrderListItem[]>([]);
  const [order, setOrder] = useState<CoordinatorOrderDetail | null>(null);
  const [rootId, setRootId] = useState("");
  const [retryId, setRetryId] = useState("");
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [lineEvidence, setLineEvidence] = useState<Record<string, string>>({});
  const [reason, setReason] = useState("");
  const [evidence, setEvidence] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const roots =
    order?.allocations?.filter(
      (lot) =>
        lot.retry_no === null &&
        lot.shipments.some((shipment) => shipment.status === "RESULT_RECORDED"),
    ) ?? [];
  const selectedRoot = roots.find((lot) => lot.id === rootId);
  const heldRetries =
    order?.allocations?.filter(
      (lot) => lot.retry_no !== null && lot.status === "HELD",
    ) ?? [];
  const outside =
    order?.allocations?.flatMap((lot) =>
      lot.lines
        .filter((line) => line.unreconciled_quantity > 0)
        .map((line) => ({ ...line, warehouse: lot.warehouse_code })),
    ) ?? [];
  const productCode = (id: string) =>
    order?.items.find((item) => item.id === id)?.product_code_snapshot ?? id;

  async function load(id: string) {
    const detail = await ordersApi.getOrder(id);
    if (isCoordinatorOrder(detail, "COORDINATOR")) setOrder(detail);
  }

  async function run(action: () => Promise<unknown>, message = "") {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
      setNotice(message);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Không thể xử lý ngoại lệ.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function search(event: FormEvent) {
    event.preventDefault();
    if (!query.trim()) return;
    setOrder(null);
    setRootId("");
    setRetryId("");
    setQuantities({});
    setLineEvidence({});
    await run(async () => {
      const list = (
        await ordersApi.listOrders({ q: query, status: "CONFIRMED" })
      ).items;
      setMatches(list);
      const exact =
        list.find(
          (item) =>
            item.order_code.toLowerCase() === query.trim().toLowerCase(),
        ) ?? (list.length === 1 ? list[0] : undefined);
      if (exact) await load(exact.id);
      if (list.length === 0) setError("Không tìm thấy đơn đã xác nhận.");
    });
  }

  async function mutate(
    event: FormEvent,
    action: () => Promise<unknown>,
    message: string,
  ) {
    event.preventDefault();
    if (!order || !reason.trim()) {
      setError("Hãy chọn đơn và nhập lý do xử lý.");
      return;
    }
    await run(async () => {
      await action();
      await load(order.id);
      setQuantities({});
      setRetryId("");
    }, message);
  }

  return (
    <section className="management-page">
      <div className="content-head">
        <h1>Giao lại hoặc đóng thiếu</h1>
      </div>
      <form
        className="management-form"
        onSubmit={(event) => void search(event)}
      >
        <label>
          Mã đơn
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            required
          />
        </label>
        <button className="primary-button compact" disabled={busy}>
          Tìm đơn
        </button>
        {matches.length > 1 && (
          <label>
            Đơn hàng
            <select
              value={order?.id ?? ""}
              onChange={(event) => {
                const id = event.target.value;
                setRootId("");
                setRetryId("");
                setQuantities({});
                setLineEvidence({});
                if (id) void run(() => load(id));
              }}
            >
              <option value="">Chọn đơn</option>
              {matches.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.order_code}
                </option>
              ))}
            </select>
          </label>
        )}
      </form>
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
      {order && (
        <>
          <section className="management-card">
            <h2>
              {order.order_code} · {order.fulfillment_outcome ?? "Đang xử lý"}
            </h2>
            {order.items.map((item) => (
              <p key={item.id}>
                {item.product_code_snapshot} · Đã giao{" "}
                {item.delivery_progress?.delivered_quantity ?? 0} · Thiếu{" "}
                {item.delivery_progress?.missing_quantity ?? item.quantity}
              </p>
            ))}
          </section>
          {order.fulfillment_outcome === "OPEN" && (
            <>
              <label>
                Lý do xử lý
                <input
                  value={reason}
                  maxLength={500}
                  onChange={(event) => setReason(event.target.value)}
                />
              </label>
              {roots.length > 0 && (
                <section className="management-card">
                  <h2>Tạo lô giao lại</h2>
                  <form
                    className="management-form"
                    onSubmit={(event) =>
                      void mutate(
                        event,
                        () =>
                          controlApi.createCarrierRetry({
                            root_allocation_id: rootId,
                            lines: (selectedRoot?.lines ?? [])
                              .map((line) => ({
                                order_item_id: line.order_item_id,
                                quantity: Number(
                                  quantities[line.order_item_id] || 0,
                                ),
                              }))
                              .filter((line) => line.quantity > 0),
                            reason,
                          }),
                        "Đã giữ hàng cho lô giao lại. Lượt được tính khi xuất kho.",
                      )
                    }
                  >
                    <label>
                      Lô gốc
                      <select
                        aria-label="Lô gốc"
                        required
                        value={rootId}
                        onChange={(event) => {
                          setRootId(event.target.value);
                          setQuantities({});
                        }}
                      >
                        <option value="">Chọn lô</option>
                        {roots.map((lot) => (
                          <option key={lot.id} value={lot.id}>
                            {lot.warehouse_code} ·{" "}
                            {
                              lot.shipments.find(
                                (shipment) =>
                                  shipment.status === "RESULT_RECORDED",
                              )?.tracking_code
                            }
                          </option>
                        ))}
                      </select>
                    </label>
                    {selectedRoot?.lines.map((line) => (
                      <label key={line.order_item_id}>
                        {productCode(line.order_item_id)}
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={quantities[line.order_item_id] ?? ""}
                          onChange={(event) =>
                            setQuantities({
                              ...quantities,
                              [line.order_item_id]: event.target.value,
                            })
                          }
                        />
                      </label>
                    ))}
                    <button
                      className="primary-button compact"
                      disabled={busy || !selectedRoot}
                    >
                      Duyệt giao lại
                    </button>
                  </form>
                </section>
              )}
              {heldRetries.length > 0 && (
                <section className="management-card">
                  <h2>Hủy lô giao lại chưa xuất</h2>
                  <form
                    className="management-form"
                    onSubmit={(event) =>
                      void mutate(
                        event,
                        () => controlApi.cancelCarrierRetry(retryId, reason),
                        "Đã hủy lô và giải phóng lượng giữ.",
                      )
                    }
                  >
                    <label>
                      Lô giao lại
                      <select
                        required
                        value={retryId}
                        onChange={(event) => setRetryId(event.target.value)}
                      >
                        <option value="">Chọn lô</option>
                        {heldRetries.map((lot) => (
                          <option key={lot.id} value={lot.id}>
                            {lot.warehouse_code} · lượt {lot.retry_no} ·{" "}
                            {lot.id}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      className="text-button danger"
                      disabled={busy || !retryId}
                    >
                      Hủy lô chưa xuất
                    </button>
                  </form>
                </section>
              )}
              <section className="management-card">
                <h2>Kết thúc giao thiếu</h2>
                <form
                  className="management-form"
                  onSubmit={(event) =>
                    void mutate(
                      event,
                      () =>
                        controlApi.closeShort(order.id, {
                          expected_version: order.version!,
                          reason,
                          evidence,
                          unrecoverable: outside.map((line) => ({
                            allocation_item_id: line.allocation_item_id,
                            quantity: line.unreconciled_quantity,
                            evidence: lineEvidence[line.allocation_item_id],
                          })),
                        }),
                      "Đã đóng phần thiếu và lưu bằng chứng đối soát.",
                    )
                  }
                >
                  <label>
                    Chứng cứ đối soát
                    <input
                      required
                      maxLength={500}
                      value={evidence}
                      onChange={(event) => setEvidence(event.target.value)}
                    />
                  </label>
                  {outside.map((line) => (
                    <label key={line.allocation_item_id}>
                      Chứng cứ không thể thu hồi {line.unreconciled_quantity} ·{" "}
                      {line.warehouse} · {productCode(line.order_item_id)}
                      <input
                        required
                        maxLength={500}
                        value={lineEvidence[line.allocation_item_id] ?? ""}
                        onChange={(event) =>
                          setLineEvidence({
                            ...lineEvidence,
                            [line.allocation_item_id]: event.target.value,
                          })
                        }
                      />
                    </label>
                  ))}
                  <button
                    className="primary-button compact"
                    disabled={busy || !order.version}
                  >
                    Đóng phần thiếu
                  </button>
                </form>
              </section>
            </>
          )}
        </>
      )}
    </section>
  );
}
