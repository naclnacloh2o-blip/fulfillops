import { useState, type FormEvent } from "react";
import { OUTCOME_LABELS, StatusBadge } from "../../shared/ui/ops-ui";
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
      if (list.length === 0) setError("Không tìm thấy đơn hàng đã xác nhận.");
    });
  }

  async function mutate(
    event: FormEvent,
    action: () => Promise<unknown>,
    message: string,
  ) {
    event.preventDefault();
    if (!order || !reason.trim()) {
      setError("Hãy chọn đơn hàng và ghi rõ lý do xử lý.");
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
        <div>
          <span className="eyebrow">
            <span className="dot" /> XỬ LÝ NGOẠI LỆ SAU GIAO HÀNG
          </span>
          <h1>Giao lại hoặc đóng thiếu</h1>
          <p>
            Tra cứu đơn hàng phát sinh giao thiếu hoặc thất bại để lập lô giao
            lại từ lượng hàng hoàn hoặc đóng đơn thiếu có đối soát.
          </p>
        </div>
      </div>

      <section className="ops-card">
        <div className="ops-card__header">
          <div>
            <h2>Tra cứu đơn hàng cần xử lý</h2>
            <p className="ops-card__desc">
              Nhập mã đơn đã xác nhận để kiểm tra số lượng đã giao và phần còn
              thiếu.
            </p>
          </div>
        </div>
        <form onSubmit={(event) => void search(event)}>
          <div className="ops-grid">
            <label>
              Mã đơn
              <input
                placeholder="Nhập mã đơn hàng…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                required
              />
            </label>
            {matches.length > 1 && (
              <label>
                Đơn hàng khớp kết quả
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
          </div>
          <div className="ops-card__footer">
            <span className="ops-card__desc">
              Chỉ các đơn đã xác nhận mới phát sinh nghiệp vụ giao lại hoặc đóng
              thiếu.
            </span>
            <div className="ops-card__footer-end">
              <button className="primary-button compact" disabled={busy}>
                Tìm đơn
              </button>
            </div>
          </div>
        </form>
      </section>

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
          <section className="ops-card">
            <div className="ops-card__header">
              <div>
                <h2>Đơn hàng {order.order_code}</h2>
                <p className="ops-card__desc">
                  Tổng hợp số lượng đã giao thành công và số lượng còn thiếu
                  trên từng mặt hàng.
                </p>
              </div>
              <StatusBadge
                status={order.fulfillment_outcome ?? "OPEN"}
                label={
                  order.fulfillment_outcome
                    ? (OUTCOME_LABELS[order.fulfillment_outcome] ??
                      order.fulfillment_outcome)
                    : "Đang xử lý"
                }
              />
            </div>

            <div className="table-scroll">
              <table className="management-table">
                <thead>
                  <tr>
                    <th scope="col">Mã sản phẩm</th>
                    <th scope="col">Tên mặt hàng</th>
                    <th scope="col" className="num-col">
                      Đã giao
                    </th>
                    <th scope="col" className="num-col">
                      Còn thiếu
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.product_code_snapshot}</strong>
                      </td>
                      <td>{item.product_name_snapshot}</td>
                      <td className="num-col">
                        {item.delivery_progress?.delivered_quantity ?? 0}
                      </td>
                      <td className="num-col">
                        <strong>
                          {item.delivery_progress?.missing_quantity ??
                            item.quantity}
                        </strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {order.fulfillment_outcome === "OPEN" && (
            <>
              <section className="ops-card">
                <div className="ops-card__header">
                  <div>
                    <h2>Lý do điều phối chung</h2>
                    <p className="ops-card__desc">
                      Áp dụng cho quyết định duyệt giao lại, hủy lô giao lại
                      hoặc đóng đơn thiếu bên dưới.
                    </p>
                  </div>
                </div>
                <div className="ops-grid ops-grid--2">
                  <label className="ops-field--full">
                    Lý do xử lý
                    <input
                      placeholder="Ghi rõ căn cứ đối soát với khách hàng và kho"
                      value={reason}
                      maxLength={500}
                      onChange={(event) => setReason(event.target.value)}
                    />
                  </label>
                </div>
              </section>

              {roots.length > 0 && (
                <section className="ops-card">
                  <div className="ops-card__header">
                    <div>
                      <h2>Tạo lô giao lại</h2>
                      <p className="ops-card__desc">
                        Giữ tồn kho tại điểm kho gốc để xuất lô giao bù cho phần
                        số lượng khách chưa nhận đủ.
                      </p>
                    </div>
                  </div>
                  <form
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
                        "Đã giữ hàng cho lô giao lại. Lượt giao lại sẽ được tính khi kho xuất hàng.",
                      )
                    }
                  >
                    <div className="ops-grid">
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
                          <option value="">Chọn lô gốc cần giao lại</option>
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
                            placeholder="Số lượng giao lại"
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
                    </div>
                    <div className="ops-card__footer">
                      <span className="ops-card__desc">
                        Sau khi duyệt, kho sẽ nhận nhiệm vụ soạn và xuất lô giao
                        lại.
                      </span>
                      <div className="ops-card__footer-end">
                        <button
                          className="primary-button compact"
                          disabled={busy || !selectedRoot}
                        >
                          Duyệt giao lại
                        </button>
                      </div>
                    </div>
                  </form>
                </section>
              )}

              <section className="ops-card">
                <div className="ops-card__header">
                  <div>
                    <h2>Thao tác ngoại lệ & kết thúc đơn thiếu</h2>
                    <p className="ops-card__desc">
                      Các quyết định dừng giao lại hoặc chốt đóng đơn thiếu cần
                      đính kèm đầy đủ chứng cứ đối soát.
                    </p>
                  </div>
                </div>

                {heldRetries.length > 0 && (
                  <form
                    className="exception-panel exception-panel--warning"
                    style={{ marginTop: 0, marginBottom: "16px" }}
                    onSubmit={(event) =>
                      void mutate(
                        event,
                        () => controlApi.cancelCarrierRetry(retryId, reason),
                        "Đã hủy lô giao lại và giải phóng lượng hàng đang giữ.",
                      )
                    }
                  >
                    <div className="exception-panel__head">
                      <strong>
                        Điều chỉnh ngoại lệ · Hủy lô giao lại chưa xuất kho
                      </strong>
                      <p>
                        Giải phóng lượng hàng đang giữ khi khách đổi ý hoặc cần
                        lập lại phương án xử lý khác.
                      </p>
                    </div>
                    <div className="ops-grid ops-grid--2">
                      <label>
                        Lô giao lại
                        <select
                          required
                          value={retryId}
                          onChange={(event) => setRetryId(event.target.value)}
                        >
                          <option value="">Chọn lô giao lại đang giữ</option>
                          {heldRetries.map((lot) => (
                            <option key={lot.id} value={lot.id}>
                              Kho {lot.warehouse_code} · Lượt {lot.retry_no} ·{" "}
                              {lot.id}
                            </option>
                          ))}
                        </select>
                      </label>
                      <div className="exception-panel__actions">
                        <button
                          className="danger-button"
                          disabled={busy || !retryId}
                        >
                          Hủy lô chưa xuất
                        </button>
                      </div>
                    </div>
                  </form>
                )}

                <form
                  className="exception-panel"
                  style={{ marginTop: 0 }}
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
                      "Đã đóng phần thiếu và lưu trữ đầy đủ chứng cứ đối soát.",
                    )
                  }
                >
                  <div className="exception-panel__head">
                    <strong>Khu vực rủi ro · Đóng đơn thiếu (Kết thúc giao thiếu)</strong>
                    <p>
                      Chốt kết thúc đơn hàng với số lượng đã giao thực tế; phần
                      còn thiếu sẽ không giao tiếp và bắt buộc lưu biên bản đối
                      soát.
                    </p>
                  </div>
                  <div className="ops-grid ops-grid--2">
                    <label className="ops-field--full">
                      Chứng cứ đối soát
                      <input
                        required
                        maxLength={500}
                        placeholder="Số biên bản xác nhận với khách hàng / đối tác vận chuyển"
                        value={evidence}
                        onChange={(event) => setEvidence(event.target.value)}
                      />
                    </label>
                    {outside.map((line) => (
                      <label
                        key={line.allocation_item_id}
                        className="ops-field--full"
                      >
                        Chứng cứ không thể thu hồi {line.unreconciled_quantity} ·{" "}
                        {line.warehouse} · {productCode(line.order_item_id)}
                        <input
                          required
                          maxLength={500}
                          placeholder="Ghi rõ biên bản thất lạc / đền bù của đối tác"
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
                  </div>
                  <div className="exception-panel__actions">
                    <button
                      className="danger-button"
                      disabled={busy || !order.version}
                    >
                      Đóng phần thiếu
                    </button>
                  </div>
                </form>
              </section>
            </>
          )}
        </>
      )}
    </section>
  );
}
