import React, { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { Role } from "../auth/auth-api";
import {
  AVAILABILITY_LABELS,
  formatVnDateTime,
  formatVnd,
  isCoordinatorOrder,
  ORDER_STATUS_LABELS,
  ordersApi,
  UNIT_LABELS,
  type CatalogProductOption,
  type OrderAvailability,
  type OrderDetail,
  type OrderListItem,
  type OrderAuditItem,
  type OrderFulfillmentProgress,
} from "./orders-api";

interface FormItemRow {
  product_id: string;
  quantity: string;
  unit_price_vnd?: string;
}

const PROGRESS_LABELS: Record<OrderFulfillmentProgress["fulfillment_status"], string> = {
  CANCELLED: "Đã hủy",
  CLOSED_SHORT: "Đã đóng giao thiếu",
  DELIVERED: "Đã giao đủ",
  IN_TRANSIT: "Đang vận chuyển",
  PARTIALLY_DELIVERED: "Đã giao một phần",
  EXCEPTION: "Có ngoại lệ",
  READY_FOR_TRANSPORT: "Chờ vận chuyển",
  PREPARING: "Đang xử lý tại kho",
  UNALLOCATED: "Chưa phân bổ",
};

function toVietnamDateTimeInput(timestamp: string | null | undefined): string {
  if (!timestamp) return "";
  return new Date(new Date(timestamp).getTime() + 7 * 3600 * 1000).toISOString().slice(0, -1);
}

export function OrdersPage({
  role,
  onNavigateImports,
}: {
  role: Role;
  onNavigateImports?: () => void;
}) {
  const isCoordinator = role === "COORDINATOR";
  const [confirmationWarehouse, setConfirmationWarehouse] = useState("");

  const [orders, setOrders] = useState<OrderListItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalItems, setTotalItems] = useState(0);
  const [outcome, setOutcome] = useState("");
  const [due, setDue] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const initialBatchFilter = new URLSearchParams(window.location.search).get("import_batch_id") ?? "";
  const [batchInput, setBatchInput] = useState(initialBatchFilter);
  const [batchFilter, setBatchFilter] = useState(initialBatchFilter);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState("");

  const [selectedOrder, setSelectedOrder] = useState<OrderDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [actionNotice, setActionNotice] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [progress, setProgress] = useState<OrderFulfillmentProgress | null>(null);
  const [auditItems, setAuditItems] = useState<OrderAuditItem[] | null>(null);
  const [auditPage, setAuditPage] = useState(1);
  const [auditTotalPages, setAuditTotalPages] = useState(1);

  const [availability, setAvailability] = useState<OrderAvailability | null>(
    null,
  );
  const [loadingAvailability, setLoadingAvailability] = useState(false);

  const [formMode, setFormMode] = useState<"closed" | "create" | "edit">(
    "closed",
  );
  const [formOrderCode, setFormOrderCode] = useState("");
  const codeInputEditedRef = useRef(false);
  const codeSuggestionSessionRef = useRef(0);
  const [formRecipient, setFormRecipient] = useState("");
  const [formAddress, setFormAddress] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formDeliveryTime, setFormDeliveryTime] = useState("");
  const [formUpdateReason, setFormUpdateReason] = useState("");
  const [formItems, setFormItems] = useState<FormItemRow[]>([
    { product_id: "", quantity: "1" },
  ]);
  const [formError, setFormError] = useState("");
  const [formBusy, setFormBusy] = useState(false);
  const [catalogProducts, setCatalogProducts] = useState<
    CatalogProductOption[]
  >([]);
  const [catalogError, setCatalogError] = useState("");
  const confirmedContactEdit =
    formMode === "edit" &&
    selectedOrder !== null &&
    isCoordinatorOrder(selectedOrder, role) &&
    selectedOrder.status === "CONFIRMED";
  const contactEditChanged =
    confirmedContactEdit &&
    (formAddress !== selectedOrder.delivery_address ||
      (formPhone.trim() || null) !== selectedOrder.recipient_phone);

  const [listRevision, setListRevision] = useState(0);
  const listRequest = useRef(0);
  const fetchOrders = useCallback(async () => {
    const request = ++listRequest.current;
    setLoadingList(true);
    setListError("");
    try {
      const response = await ordersApi.listOrders({
        page,
        page_size: 20,
        fulfillment_status: isCoordinator ? outcome || undefined : undefined,
        expected_delivery_at: isCoordinator ? due || undefined : undefined,
        status: statusFilter || undefined,
        q: appliedQuery || undefined,
        import_batch_id: isCoordinator ? batchFilter || undefined : undefined,
      });
      if (request !== listRequest.current) return;
      setOrders(response.items);
      setTotalPages(response.pagination.total_pages);
      setTotalItems(response.pagination.total_items);
    } catch (err) {
      if (request !== listRequest.current) return;
      setOrders([]);
      setTotalPages(0);
      setTotalItems(0);
      setListError(
        err instanceof Error
          ? err.message
          : "Không thể tải danh sách đơn hàng.",
      );
    } finally {
      if (request === listRequest.current) setLoadingList(false);
    }
  }, [page, outcome, due, statusFilter, appliedQuery, batchFilter, isCoordinator]);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders, listRevision]);

  useEffect(() => {
    if (isCoordinator) {
      void ordersApi
        .listCatalogProducts()
        .then(setCatalogProducts)
        .catch((err: unknown) => {
          setCatalogError(
            err instanceof Error
              ? err.message
              : "Không thể tải danh sách sản phẩm.",
          );
        });
    }
  }, [isCoordinator]);

  function closeOrderForm() {
    ++codeSuggestionSessionRef.current;
    codeInputEditedRef.current = false;
    setFormMode("closed");
    setFormUpdateReason("");
  }

  async function openOrderDetail(id: string) {
    setLoadingDetail(true);
    setDetailError("");
    setActionNotice("");
    setAvailability(null);
    closeOrderForm();
    setAuditItems(null);
    setCancelReason("");
    setProgress(null);
    try {
      const detail = await ordersApi.getOrder(id);
      setSelectedOrder(detail);
    } catch (err) {
      setDetailError(
        err instanceof Error ? err.message : "Không thể tải chi tiết đơn hàng.",
      );
    } finally {
      setLoadingDetail(false);
    }
  }

  async function handleLoadProgress(orderId: string) {
    setActionBusy(true);
    setDetailError("");
    try {
      setProgress(await ordersApi.getFulfillmentProgress(orderId));
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : "Không thể đọc tiến độ.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleCheckAvailability(orderId: string) {
    setLoadingAvailability(true);
    setDetailError("");
    try {
      const result = await ordersApi.getAvailability(orderId);
      setAvailability(result);
      setConfirmationWarehouse("");
    } catch (err) {
      setDetailError(
        err instanceof Error
          ? err.message
          : "Không thể kiểm tra khả năng đáp ứng.",
      );
    } finally {
      setLoadingAvailability(false);
    }
  }

  async function handleConfirmOrder(orderId: string) {
    setActionBusy(true);
    setDetailError("");
    setActionNotice("");
    try {
      const updated = await ordersApi.confirmOrder(orderId, confirmationWarehouse);
      setSelectedOrder(updated);
      setAvailability(null);
      setActionNotice(
        "Đã xác nhận đơn, giữ đủ hàng tại kho đã chọn và tạo nhiệm vụ soạn.",
      );
      setListRevision((revision) => revision + 1);
    } catch (err) {
      setDetailError(
        err instanceof Error ? err.message : "Không thể xác nhận đơn hàng.",
      );
    } finally {
      setActionBusy(false);
    }
  }

  async function handleCancelOrder(orderId: string) {
    setActionBusy(true);
    setDetailError("");
    setActionNotice("");
    try {
      const updated = await ordersApi.cancelOrder(orderId, cancelReason);
      setSelectedOrder(updated);
      setProgress(null);
      setActionNotice("Đơn hàng đã chuyển sang trạng thái CANCELLED.");
      setCancelReason("");
      setListRevision((revision) => revision + 1);
    } catch (err) {
      setDetailError(
        err instanceof Error ? err.message : "Không thể hủy đơn hàng.",
      );
    } finally {
      setActionBusy(false);
    }
  }

  async function openCreateForm() {
    const suggestionSession = ++codeSuggestionSessionRef.current;
    codeInputEditedRef.current = false;
    setFormOrderCode("");
    setFormMode("create");
    setFormError("");
    setActionNotice("");
    setFormRecipient("");
    setFormAddress("");
    setFormPhone("");
    setFormDeliveryTime("");
    setFormUpdateReason("");
    const activeFirst = catalogProducts.find((p) => p.active);
    setFormItems([
      { product_id: activeFirst ? activeFirst.id : "", quantity: "1" },
    ]);
    try {
      const suggested = await ordersApi.suggestCode();
      if (
        codeSuggestionSessionRef.current === suggestionSession &&
        !codeInputEditedRef.current
      ) {
        setFormOrderCode(suggested.order_code);
      }
    } catch {
      if (
        codeSuggestionSessionRef.current === suggestionSession &&
        !codeInputEditedRef.current
      ) {
        setFormOrderCode("");
      }
    }
  }

  function openEditForm(order: OrderDetail) {
    if (!isCoordinatorOrder(order, role)) return;
    ++codeSuggestionSessionRef.current;
    codeInputEditedRef.current = true;
    setFormMode("edit");
    setFormError("");
    setActionNotice("");
    setFormOrderCode(order.order_code);
    setFormRecipient(order.recipient_name);
    setFormAddress(order.delivery_address);
    setFormPhone(order.recipient_phone ?? "");
    setFormDeliveryTime(toVietnamDateTimeInput(order.expected_delivery_at));
    setFormUpdateReason("");
    setFormItems(
      order.items.map((item) => ({
        product_id: item.product_id,
        quantity: String(item.quantity),
        unit_price_vnd: item.unit_price_vnd_snapshot,
      })),
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSuggestCode() {
    const suggestionSession = ++codeSuggestionSessionRef.current;
    codeInputEditedRef.current = false;
    setFormError("");
    try {
      const suggested = await ordersApi.suggestCode();
      if (
        codeSuggestionSessionRef.current === suggestionSession &&
        !codeInputEditedRef.current
      ) {
        setFormOrderCode(suggested.order_code);
      }
    } catch (err) {
      if (codeSuggestionSessionRef.current === suggestionSession) {
        setFormError(
          err instanceof Error ? err.message : "Không thể lấy mã gợi ý.",
        );
      }
    }
  }

  async function handleSubmitOrderForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setFormBusy(true);
    try {
      const parsedItems = formItems.map((row) => ({
        product_id: row.product_id.trim(),
        quantity: Number(row.quantity.trim()),
        ...(row.unit_price_vnd?.trim() ? { unit_price_vnd: row.unit_price_vnd.trim() } : {}),
      }));
      const deliveryMetadata = {
        recipient_phone: formPhone.trim() || null,
        expected_delivery_at: formDeliveryTime ? new Date(formDeliveryTime + "+07:00").toISOString() : null,
      };
      if (formMode === "create") {
        const created = await ordersApi.createOrder({
          order_code: formOrderCode,
          recipient_name: formRecipient,
          delivery_address: formAddress,
          ...deliveryMetadata,
          items: parsedItems,
        });
        setSelectedOrder(created);
        setProgress(null);
        setAvailability(null);
        closeOrderForm();
        setActionNotice("Đã tạo đơn hàng nháp (DRAFT) thành công.");
        setListRevision((revision) => revision + 1);
      } else if (formMode === "edit" && selectedOrder) {
        const contactOnly =
          isCoordinatorOrder(selectedOrder, role) &&
          selectedOrder.status === "CONFIRMED";
        const updated = await ordersApi.updateOrder(selectedOrder.id, {
          reason: formUpdateReason.trim(),
          ...(contactOnly
            ? {
                ...(formAddress !== selectedOrder.delivery_address
                  ? { delivery_address: formAddress }
                  : {}),
                ...(deliveryMetadata.recipient_phone !==
                selectedOrder.recipient_phone
                  ? { recipient_phone: deliveryMetadata.recipient_phone }
                  : {}),
              }
            : {
                delivery_address: formAddress,
                recipient_phone: deliveryMetadata.recipient_phone,
                order_code: formOrderCode,
                recipient_name: formRecipient,
                expected_delivery_at: deliveryMetadata.expected_delivery_at,
                items: parsedItems,
              }),
          ...(isCoordinatorOrder(selectedOrder, role) && selectedOrder.version !== undefined
            ? { expected_version: selectedOrder.version }
            : {}),
        });
        setSelectedOrder(updated);
        setProgress(null);
        setAvailability(null);
        closeOrderForm();
        setActionNotice(
          contactOnly
            ? "Đã cập nhật địa chỉ và điện thoại trước khi bàn giao cho bên vận chuyển."
            : "Đã lưu thay đổi đơn hàng. Kết quả kiểm tra khả năng đáp ứng cũ đã được xóa để tính lại.",
        );
        setListRevision((revision) => revision + 1);
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Không thể lưu đơn hàng.",
      );
    } finally {
      setFormBusy(false);
    }
  }

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setAppliedQuery(searchInput.trim());
    setBatchFilter(batchInput.trim());
  }

  async function handleLoadAudit(orderId: string, nextPage = 1) {
    setActionBusy(true); setDetailError("");
    try {
      const response = await ordersApi.getAudit(orderId, nextPage);
      setAuditItems(response.items);
      setAuditPage(response.pagination.page);
      setAuditTotalPages(Math.max(1, response.pagination.total_pages));
    }
    catch (err) { setDetailError(err instanceof Error ? err.message : "Không thể tải lịch sử đơn hàng."); }
    finally { setActionBusy(false); }
  }

  return (
    <div className="orders-workspace">
      <div className="content-head">
        <div>
          <div className="eyebrow pink">
            <span className="dot" /> QUẢN LÝ ĐƠN HÀNG
          </div>
          <h1>Đơn hàng</h1>
          <p>
            {isCoordinator
              ? "Tạo đơn nháp, xác nhận, chỉnh sửa, hủy đơn và kiểm tra khả năng đáp ứng theo từng kho."
              : role === "WAREHOUSE_STAFF"
                ? "Tra cứu thông tin đơn hàng tối thiểu thuộc kho được phân công (chỉ đọc, ẩn giá tiền và thông tin khách hàng)."
                : "Xem danh sách đơn hàng và chi tiết hàng hóa/số lượng cần kiểm đếm."}
          </p>
        </div>
        {isCoordinator && (
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="logout-button"
              onClick={() => void openCreateForm()}
            >
              + Tạo đơn thủ công
            </button>
            {onNavigateImports && (
              <button
                type="button"
                className="logout-button"
                onClick={onNavigateImports}
              >
                ⇧ Nhập đơn từ CSV
              </button>
            )}
          </div>
        )}
      </div>

      {formMode !== "closed" && isCoordinator && (
        <section
          className="feature-card"
          style={{ marginBottom: "24px", padding: "24px" }}
          aria-label={
            formMode === "create" ? "Form tạo đơn hàng" : "Form sửa đơn hàng"
          }
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "14px",
            }}
          >
            <h2 style={{ margin: 0, fontSize: "20px" }}>
              {formMode === "create"
                ? "Tạo đơn hàng nháp mới (DRAFT)"
                : `${confirmedContactEdit ? "Sửa liên hệ giao hàng" : "Chỉnh sửa đơn hàng"} ${selectedOrder?.order_code ?? ""}`}
            </h2>
            <button
              type="button"
              className="logout-button"
              onClick={closeOrderForm}
            >
              Đóng
            </button>
          </div>

          {formError && (
            <div className="form-error" role="alert">
              {formError}
            </div>
          )}

          {confirmedContactEdit && (
            <p role="status">
              Đơn đã xác nhận. Chỉ được sửa địa chỉ và điện thoại trước khi bàn
              giao thành công cho bên vận chuyển.
            </p>
          )}

          <form onSubmit={(e) => void handleSubmitOrderForm(e)}>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                gap: "14px",
                marginBottom: "14px",
              }}
            >
              <div>
                <label
                  htmlFor="order-code-input"
                  style={{
                    display: "block",
                    fontSize: "12px",
                    fontWeight: 700,
                    marginBottom: "6px",
                  }}
                >
                  Mã đơn hàng (a-z, 0-9, _, -)
                </label>
                <div style={{ display: "flex", gap: "8px" }}>
                  <input
                    id="order-code-input"
                    value={formOrderCode}
                    onChange={(e) => {
                      codeInputEditedRef.current = true;
                      setFormOrderCode(e.target.value);
                    }}
                    placeholder="Ví dụ: dh-20261102-001"
                    required
                    maxLength={50}
                    disabled={confirmedContactEdit}
                    style={{
                      flex: 1,
                      height: "40px",
                      padding: "0 12px",
                      borderRadius: "8px",
                      border: "1px solid var(--orders-input-border)",
                    }}
                  />
                  <button
                    type="button"
                    className="logout-button"
                    disabled={confirmedContactEdit}
                    onClick={() => void handleSuggestCode()}
                  >
                    Gợi ý mã
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="recipient-name-input"
                  style={{
                    display: "block",
                    fontSize: "12px",
                    fontWeight: 700,
                    marginBottom: "6px",
                  }}
                >
                  Tên người nhận (1–200 ký tự)
                </label>
                <input
                  id="recipient-name-input"
                  value={formRecipient}
                  onChange={(e) => setFormRecipient(e.target.value)}
                  placeholder="Nhập tên người nhận"
                  required
                  maxLength={200}
                  disabled={confirmedContactEdit}
                  style={{
                    width: "100%",
                    height: "40px",
                    padding: "0 12px",
                    borderRadius: "8px",
                    border: "1px solid var(--orders-input-border)",
                  }}
                />
              </div>
            </div>

            <div style={{ marginBottom: "16px" }}>
              <label
                htmlFor="delivery-address-input"
                style={{
                  display: "block",
                  fontSize: "12px",
                  fontWeight: 700,
                  marginBottom: "6px",
                }}
              >
                Địa chỉ giao hàng (bắt buộc, tối đa 500 ký tự)
              </label>
              <input
                id="delivery-address-input"
                value={formAddress}
                onChange={(e) => setFormAddress(e.target.value)}
                placeholder="Nhập địa chỉ giao hàng đầy đủ"
                required
                maxLength={500}
                style={{
                  width: "100%",
                  height: "40px",
                  padding: "0 12px",
                  borderRadius: "8px",
                  border: "1px solid var(--orders-input-border)",
                }}
              />
            </div>
            <div className="ops-grid ops-grid--2" style={{ marginBottom: "16px" }}>
              <label>
                Điện thoại người nhận
                <input type="tel" required={formMode === "create" || (confirmedContactEdit && !!selectedOrder.recipient_phone)} maxLength={25} value={formPhone} onChange={(event) => setFormPhone(event.target.value)} />
              </label>
              {!confirmedContactEdit && (
                <label>
                  Hẹn giao (giờ Việt Nam)
                  <input
                    type="datetime-local"
                    step="0.001"
                    value={formDeliveryTime}
                    onChange={(event) =>
                      setFormDeliveryTime(event.target.value)
                    }
                  />
                </label>
              )}

              {formMode === "edit" && (
                <label className="ops-field--full">
                  Lý do sửa đơn (bắt buộc, tối đa 500 ký tự)
                  <input
                    value={formUpdateReason}
                    onChange={(event) => setFormUpdateReason(event.target.value)}
                    required
                    minLength={1}
                    maxLength={500}
                    placeholder="Nêu lý do nghiệp vụ của lần sửa này"
                  />
                </label>
              )}
            </div>

            {!confirmedContactEdit && (
              <div style={{ marginBottom: "14px" }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "8px",
                }}
              >
                <strong style={{ fontSize: "13px" }}>
                  Danh sách dòng sản phẩm (không lặp sản phẩm trong cùng đơn)
                </strong>
                <button
                  type="button"
                  className="logout-button"
                  onClick={() =>
                    setFormItems([
                      ...formItems,
                      { product_id: "", quantity: "1" },
                    ])
                  }
                >
                  + Thêm dòng sản phẩm
                </button>
              </div>

              {catalogError && (
                <p role="alert">
                  Không thể tải danh sách sản phẩm: {catalogError}
                </p>
              )}
              {formItems.map((row, idx) => (
                <div
                  key={idx}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "minmax(0, 1fr) 100px minmax(100px, 180px) auto",
                    gap: "10px",
                    marginBottom: "8px",
                    alignItems: "center",
                  }}
                >
                  {catalogProducts.length > 0 ? (
                    <select
                      aria-label={`Sản phẩm dòng ${idx + 1}`}
                      value={row.product_id}
                      onChange={(e) => {
                        const copy = [...formItems];
                        copy[idx] = { ...row, product_id: e.target.value, unit_price_vnd: undefined };
                        setFormItems(copy);
                      }}
                      required
                      style={{
                        height: "40px",
                        padding: "0 10px",
                        borderRadius: "8px",
                        border: "1px solid var(--orders-input-border)",
                        background: "var(--surface)",
                      }}
                    >
                      <option value="">-- Chọn sản phẩm --</option>
                      {catalogProducts.filter((p) => p.active || (formMode === "edit" && p.id === row.product_id)).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.product_code} — {p.name} ({UNIT_LABELS[p.unit]} ·{" "}
                          {formatVnd(p.current_unit_price_vnd)}
                          {p.active ? "" : " · NGỪNG HĐ"})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      aria-label={`Product UUID dòng ${idx + 1}`}
                      value={row.product_id}
                      onChange={(e) => {
                        const copy = [...formItems];
                        copy[idx] = { ...row, product_id: e.target.value, unit_price_vnd: undefined };
                        setFormItems(copy);
                      }}
                      placeholder="Nhập UUID sản phẩm (product_id)"
                      required
                      style={{
                        height: "40px",
                        padding: "0 12px",
                        borderRadius: "8px",
                        border: "1px solid var(--orders-input-border)",
                      }}
                    />
                  )}

                  <input
                    aria-label={`Số lượng dòng ${idx + 1}`}
                    type="number"
                    min={1}
                    max={2147483647}
                    step={1}
                    value={row.quantity}
                    onChange={(e) => {
                      const copy = [...formItems];
                      copy[idx] = { ...row, quantity: e.target.value };
                      setFormItems(copy);
                    }}
                    required
                    style={{
                      height: "40px",
                      padding: "0 12px",
                      borderRadius: "8px",
                      border: "1px solid var(--orders-input-border)",
                    }}
                  />

                  <input
                    aria-label={`Đơn giá dòng ${idx + 1}`}
                    inputMode="numeric"
                    pattern="[0-9]{1,19}"
                    maxLength={19}
                    placeholder="Đơn giá danh mục"
                    value={row.unit_price_vnd ?? ""}
                    onChange={(event) => setFormItems((items) => items.map((item, index) =>
                      index === idx ? { ...item, unit_price_vnd: event.target.value } : item
                    ))}
                  />

                  <button
                    type="button"
                    className="logout-button"
                    disabled={formItems.length <= 1}
                    onClick={() =>
                      setFormItems(formItems.filter((_, i) => i !== idx))
                    }
                  >
                    Xóa
                  </button>
                </div>
              ))}
              </div>
            )}

            <button
              type="submit"
              className="primary-button"
              disabled={
                formBusy ||
                (formMode === "edit" && !formUpdateReason.trim()) ||
                (confirmedContactEdit && !contactEditChanged)
              }
              style={{ maxWidth: "260px", marginTop: "10px" }}
            >
              {formBusy
                ? "Đang lưu…"
                : formMode === "create"
                  ? "Lưu đơn nháp (DRAFT)"
                  : "Lưu cập nhật đơn"}{" "}
              <span>↗</span>
            </button>
          </form>
        </section>
      )}

      <section
        className="feature-card"
        style={{ marginBottom: "24px", minHeight: "auto" }}
      >
        <form
          onSubmit={handleSearchSubmit}
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "12px",
            alignItems: "center",
            marginBottom: "16px",
          }}
        >
          <select
            aria-label="Lọc theo trạng thái"
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
            style={{
              height: "40px",
              padding: "0 12px",
              borderRadius: "8px",
              border: "1px solid var(--orders-input-border)",
              background: "var(--surface)",
            }}
          >
            <option value="">Tất cả trạng thái</option>
            <option value="DRAFT">Nháp (DRAFT)</option>
            <option value="CONFIRMED">Đã xác nhận (CONFIRMED)</option>
            <option value="CANCELLED">Đã hủy (CANCELLED)</option>
          </select>

          <input
            aria-label="Tìm kiếm đơn hàng"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={
              isCoordinator
                ? "Tìm theo mã đơn hoặc tên người nhận…"
                : "Tìm theo mã đơn hàng…"
            }
            maxLength={200}
            style={{
              flex: 1,
              minWidth: "220px",
              height: "40px",
              padding: "0 12px",
              borderRadius: "8px",
              border: "1px solid var(--orders-input-border)",
            }}
          />

          {isCoordinator && <>
            <select aria-label="Kết quả thực hiện" value={outcome}
              onChange={e => { setOutcome(e.target.value); setPage(1); }}>
              <option value="">Tất cả kết quả</option>
              {Object.entries(PROGRESS_LABELS).map(([value, label]) =>
                <option key={value} value={value}>{label}</option>)}
            </select>
            <label>Hạn giao (giờ Việt Nam) <input type="date" value={due}
              onChange={e => { setDue(e.target.value); setPage(1); }} /></label>
            <button type="button" className="logout-button" onClick={() => {
              setOutcome(""); setDue(""); setStatusFilter(""); setSearchInput(""); setAppliedQuery("");
              setBatchInput(""); setBatchFilter(""); setPage(1);
              window.history.replaceState(null, "", "/orders");
            }}>Xóa tất cả bộ lọc</button>
          </>}
          {isCoordinator && <input
            aria-label="Lọc theo mã lô CSV"
            value={batchInput}
            onChange={(e) => setBatchInput(e.target.value)}
            placeholder="import_batch_id (UUID)"
            style={{ minWidth: "250px", height: "40px", padding: "0 12px", borderRadius: "8px", border: "1px solid var(--orders-input-border)" }}
          />}

          <button type="submit" className="logout-button">
            Tìm kiếm
          </button>
          {isCoordinator && batchFilter && <button type="button" className="logout-button" onClick={() => { setBatchInput(""); setBatchFilter(""); setPage(1); window.history.replaceState(null, "", "/orders"); }}>Xóa lọc lô CSV</button>}
          <button
            type="button"
            className="logout-button"
            onClick={() => void fetchOrders()}
          >
            Làm mới ↻
          </button>
          <span style={{ fontSize: "12px", color: "var(--orders-muted)" }}>
            Tổng số: <strong>{totalItems}</strong> đơn
          </span>
        </form>

        {listError && (
          <div className="form-error" role="alert">
            {listError}
          </div>
        )}

        {loadingList ? (
          <p style={{ padding: "12px 0" }}>Đang tải danh sách đơn hàng…</p>
        ) : orders.length === 0 ? (
          <p style={{ padding: "12px 0" }}>
            Chưa có đơn hàng nào khớp với bộ lọc hiện tại.
          </p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: "13px",
              }}
            >
              <thead>
                <tr
                  style={{
                    borderBottom: "1px solid var(--orders-divider)",
                    textAlign: "left",
                  }}
                >
                  <th style={{ padding: "10px 8px" }}>Mã đơn</th>
                  <th style={{ padding: "10px 8px" }}>Trạng thái</th>
                  <th style={{ padding: "10px 8px" }}>Số loại sản phẩm</th>
                  {isCoordinator && (
                    <>
                      <th style={{ padding: "10px 8px" }}>Người nhận</th>
                      <th style={{ padding: "10px 8px" }}>Địa chỉ giao</th>
                      <th style={{ padding: "10px 8px", textAlign: "right" }}>
                        Tổng tiền (VND)
                      </th>
                      <th style={{ padding: "10px 8px" }}>Ngày tạo</th>
                    </>
                  )}
                  <th style={{ padding: "10px 8px", textAlign: "right" }}>
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody>
                {orders.map((item) => (
                  <tr
                    key={item.id}
                    style={{ borderBottom: "1px solid var(--orders-row-divider)" }}
                  >
                    <td style={{ padding: "10px 8px", fontWeight: 700 }}>
                      {item.order_code}
                    </td>
                    <td style={{ padding: "10px 8px" }}>
                      {ORDER_STATUS_LABELS[item.status]}
                    </td>
                    <td style={{ padding: "10px 8px" }}>
                      {item.item_type_count} loại
                    </td>
                    {isCoordinator && (
                      <>
                        <td style={{ padding: "10px 8px" }}>
                          {item.recipient_name}
                        </td>
                        <td style={{ padding: "10px 8px" }}>
                          {item.delivery_address}
                        </td>
                        <td
                          style={{
                            padding: "10px 8px",
                            textAlign: "right",
                            fontWeight: 700,
                          }}
                        >
                          {formatVnd(item.order_total_vnd)}
                        </td>
                        <td style={{ padding: "10px 8px" }}>
                          {formatVnDateTime(item.created_at)}
                        </td>
                      </>
                    )}
                    <td style={{ padding: "10px 8px", textAlign: "right" }}>
                      <button
                        type="button"
                        className="logout-button"
                        onClick={() => void openOrderDetail(item.id)}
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

        {totalPages > 1 && (
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginTop: "16px",
            }}
          >
            <button
              type="button"
              className="logout-button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              ← Trang trước
            </button>
            <span style={{ fontSize: "12px" }}>
              Trang {page} / {totalPages}
            </span>
            <button
              type="button"
              className="logout-button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Trang sau →
            </button>
          </div>
        )}
      </section>

      {loadingDetail && (
        <section className="feature-card" style={{ minHeight: "auto" }}>
          <p>Đang tải chi tiết đơn hàng…</p>
        </section>
      )}

      {detailError && (
        <div className="form-error" role="alert">
          {detailError}
        </div>
      )}

      {actionNotice && (
        <div className="notice" role="status">
          {actionNotice}
        </div>
      )}

      {selectedOrder && !loadingDetail && (
        <section
          className="feature-card"
          style={{ minHeight: "auto", padding: "24px" }}
          aria-label="Chi tiết đơn hàng"
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "start",
              flexWrap: "wrap",
              gap: "12px",
              marginBottom: "16px",
            }}
          >
            <div>
              <span className="eyebrow pink">CHI TIẾT ĐƠN HÀNG</span>
              <h2 style={{ margin: "6px 0" }}>
                Mã đơn: {selectedOrder.order_code}
              </h2>
              <p style={{ margin: 0, fontSize: "12px" }}>
                Trạng thái:{" "}
                <strong>{ORDER_STATUS_LABELS[selectedOrder.status]}</strong> · Số
                loại sản phẩm: <strong>{selectedOrder.item_type_count}</strong>
                {isCoordinatorOrder(selectedOrder, role) && (
                  <>
                    {" "}
                    · Tổng tiền đơn:{" "}
                    <strong>{formatVnd(selectedOrder.order_total_vnd)}</strong>
                  </>
                )}
              </p>
            </div>

            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              {isCoordinator && selectedOrder.status === "DRAFT" && (
                <button
                  type="button"
                  className="logout-button"
                  disabled={loadingAvailability}
                  onClick={() => void handleCheckAvailability(selectedOrder.id)}
                >
                  {loadingAvailability
                    ? "Đang kiểm tra tồn…"
                    : "Kiểm tra khả năng đáp ứng"}
                </button>
              )}

              {isCoordinator &&
                (selectedOrder.status === "DRAFT" ||
                  (selectedOrder.status === "CONFIRMED" &&
                    isCoordinatorOrder(selectedOrder, role) &&
                    selectedOrder.can_edit_contact === true)) && (
                <>
                  <button
                    type="button"
                    className="logout-button"
                    disabled={actionBusy}
                    onClick={() => openEditForm(selectedOrder)}
                  >
                    {selectedOrder.status === "DRAFT"
                      ? "✎ Sửa đơn"
                      : "✎ Sửa địa chỉ / điện thoại"}
                  </button>
                  <button
                    type="button"
                    className="logout-button"
                    disabled={actionBusy || !cancelReason.trim()}
                    onClick={() => void handleCancelOrder(selectedOrder.id)}
                  >
                    ✕ Hủy đơn (CANCEL)
                  </button>
                </>
              )}
              {isCoordinator && (
                <button type="button" className="logout-button" disabled={actionBusy} onClick={() => void handleLoadProgress(selectedOrder.id)}>
                  Tiến độ xử lý
                </button>
              )}
              {isCoordinator && <button type="button" className="logout-button" disabled={actionBusy} onClick={() => void handleLoadAudit(selectedOrder.id, 1)}>Lịch sử thay đổi</button>}
            </div>
          </div>

          {isCoordinator &&
            (selectedOrder.status === "DRAFT" ||
              (selectedOrder.status === "CONFIRMED" &&
                isCoordinatorOrder(selectedOrder, role) &&
                selectedOrder.can_edit_contact === true)) && (
            <label style={{ display: "block", maxWidth: "520px", marginBottom: "14px", fontSize: "12px", fontWeight: 700 }}>Lý do hủy<input aria-label="Lý do hủy" value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} maxLength={500} style={{ display: "block", width: "100%", height: "40px", marginTop: "6px", padding: "0 12px", borderRadius: "8px", border: "1px solid var(--orders-input-border)" }} /></label>
          )}

          {isCoordinatorOrder(selectedOrder, role) && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: "12px",
                padding: "12px",
                background: "var(--orders-panel)",
                borderRadius: "10px",
                marginBottom: "16px",
                fontSize: "12px",
              }}
            >
              <div>
                <strong>Người nhận:</strong> {selectedOrder.recipient_name}
              </div>
              <div>
                <strong>Địa chỉ giao:</strong> {selectedOrder.delivery_address}
              </div>
              <div><strong>Điện thoại:</strong> {selectedOrder.recipient_phone ?? "—"}</div>
              <div><strong>Hẹn giao:</strong> {formatVnDateTime(selectedOrder.expected_delivery_at)}</div>
              <div>
                <strong>Xác nhận lúc:</strong>{" "}
                {formatVnDateTime(selectedOrder.confirmed_at)}
              </div>
              <div>
                <strong>Hủy lúc:</strong>{" "}
                {formatVnDateTime(selectedOrder.cancelled_at)}
              </div>
              <div><strong>Nguồn:</strong> {selectedOrder.source ?? "—"}</div>
              <div><strong>Mã lô CSV:</strong> {selectedOrder.import_batch_id ?? "—"}</div>
              <div><strong>Version:</strong> {selectedOrder.version ?? "—"}</div>
              <div><strong>Cập nhật bởi:</strong> {selectedOrder.updated_by ?? "—"}</div>
              <div><strong>Xác nhận bởi:</strong> {selectedOrder.confirmed_by ?? "—"}</div>
              <div><strong>Hủy bởi:</strong> {selectedOrder.cancelled_by ?? "—"}</div>
              <div><strong>Lý do hủy:</strong> {selectedOrder.cancel_reason ?? "—"}</div>
            </div>
          )}

          {progress?.order_id === selectedOrder.id && <div className="movement-list" role="status">
            <h3>{PROGRESS_LABELS[progress.fulfillment_status]}</h3>
            <ul>{progress.items.map((item) =>
              <li key={item.order_item_id}><strong>{item.product_code} · Đã giao {item.delivered_quantity}/{item.ordered_quantity}</strong>
                <div>Đặt {item.ordered_quantity} · Phân bổ {item.allocated_quantity} · Đang soạn/chờ {item.warehouse_held_quantity} · Đã bàn giao {item.handed_over_quantity}</div>
                <div>Thiếu {item.missing_quantity} · Đang bù {item.supplemental_in_process_quantity} · Đã hoàn {item.returned_total_quantity} · Mất {item.lost_quantity} · Chờ đối soát {item.outside_warehouse_quantity}</div>
              </li>,
            )}</ul>
          </div>}

          {auditItems && <div className="movement-list"><h3>Lịch sử thay đổi đơn hàng</h3>{auditItems.length === 0 ? <p>Chưa có lịch sử thay đổi.</p> : auditItems.map((item) => <article key={item.id}><strong>{item.action}</strong><span>{item.reason ?? "Không ghi lý do"}</span><small>{formatVnDateTime(item.created_at)} · {item.actor_id}</small><details><summary>Dữ liệu trước/sau</summary><pre>{JSON.stringify({ before: item.before_state, after: item.after_state }, null, 2)}</pre></details></article>)}<div className="pagination"><button disabled={auditPage <= 1} onClick={() => void handleLoadAudit(selectedOrder.id, auditPage - 1)}>← Trang trước</button><span>Trang {auditPage}/{auditTotalPages}</span><button disabled={auditPage >= auditTotalPages} onClick={() => void handleLoadAudit(selectedOrder.id, auditPage + 1)}>Trang sau →</button></div></div>}

          <h3 style={{ fontSize: "15px", margin: "16px 0 8px" }}>
            Danh sách sản phẩm trong đơn (hiển thị riêng theo đơn vị tính)
          </h3>

          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: "13px",
              }}
            >
              <thead>
                <tr
                  style={{
                    borderBottom: "1px solid var(--orders-divider)",
                    textAlign: "left",
                  }}
                >
                  <th style={{ padding: "8px" }}>Mã sản phẩm (snapshot)</th>
                  <th style={{ padding: "8px" }}>Tên sản phẩm (snapshot)</th>
                  <th style={{ padding: "8px", textAlign: "right" }}>
                    Số lượng đặt
                  </th>
                  <th style={{ padding: "8px" }}>Đơn vị tính</th>
                  {isCoordinatorOrder(selectedOrder, role) && (
                    <>
                      <th style={{ padding: "8px", textAlign: "right" }}>
                        Đơn giá snapshot
                      </th>
                      <th style={{ padding: "8px", textAlign: "right" }}>
                        Khối lượng đơn vị (kg)
                      </th>
                      <th style={{ padding: "8px", textAlign: "right" }}>
                        Thành tiền dòng
                      </th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {selectedOrder.items.map((item, idx) => (
                  <tr
                    key={`${item.product_code_snapshot}-${idx}`}
                    style={{ borderBottom: "1px solid var(--orders-row-divider)" }}
                  >
                    <td style={{ padding: "8px", fontWeight: 700 }}>
                      {item.product_code_snapshot}
                    </td>
                    <td style={{ padding: "8px" }}>
                      {item.product_name_snapshot}
                    </td>
                    <td
                      style={{
                        padding: "8px",
                        textAlign: "right",
                        fontWeight: 700,
                      }}
                    >
                      {item.quantity}
                    </td>
                    <td style={{ padding: "8px" }}>
                      {UNIT_LABELS[item.unit_snapshot]}
                    </td>
                    {isCoordinatorOrder(selectedOrder, role) &&
                      "unit_price_vnd_snapshot" in item && (
                        <>
                          <td style={{ padding: "8px", textAlign: "right" }}>
                            {formatVnd(item.unit_price_vnd_snapshot)}
                          </td>
                          <td style={{ padding: "8px", textAlign: "right" }}>
                            {item.unit_weight_kg_snapshot ?? "Chưa khai báo"}
                          </td>
                          <td
                            style={{
                              padding: "8px",
                              textAlign: "right",
                              fontWeight: 700,
                            }}
                          >
                            {formatVnd(item.line_total_vnd)}
                          </td>
                        </>
                      )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {availability && (
            <div
              style={{
                marginTop: "24px",
                paddingTop: "16px",
                borderTop: "1px solid var(--orders-divider)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  marginBottom: "8px",
                }}
              >
                <h3 style={{ margin: 0, fontSize: "16px" }}>
                  Kết quả kiểm tra khả năng đáp ứng theo từng kho hoạt động
                </h3>
                <span style={{ fontSize: "11px", color: "var(--orders-muted)" }}>
                  Tính lúc: {formatVnDateTime(availability.calculated_at)} · Giữ
                  hàng: Không (chỉ đọc)
                </span>
              </div>
              <p style={{ fontSize: "12px", marginTop: 0 }}>
                Lưu ý: Kết quả được tính trực tiếp từ tồn kho hiện tại, không tự
                cộng gộp nhiều kho và không giữ hoặc trừ tồn kho.
              </p>

              {selectedOrder.status === "DRAFT" && (
                <div className="management-toolbar">
                  {availability.can_confirm ? (
                    <>
                      <label>
                        Kho giữ đủ hàng
                        <select value={confirmationWarehouse} onChange={(event) => setConfirmationWarehouse(event.target.value)}>
                          <option value="">Chọn kho đủ hàng</option>
                          {availability.warehouses.filter((warehouse) => warehouse.status === "ENOUGH").map((warehouse) => (
                            <option key={warehouse.warehouse_id} value={warehouse.warehouse_id}>
                              {warehouse.warehouse_code} · {warehouse.warehouse_name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button type="button" className="primary-button compact"
                        disabled={actionBusy || !confirmationWarehouse}
                        onClick={() => void handleConfirmOrder(selectedOrder.id)}>
                        Xác nhận và giữ hàng
                      </button>
                    </>
                  ) : <p role="status">Chưa có một kho đáp ứng toàn bộ đơn hàng.</p>}
                </div>
              )}
              <p className="field-hint">Điều phối viên tự chọn một kho đủ toàn bộ đơn hàng.</p>
              {availability.warehouses.length === 0 ? (
                <p style={{ fontSize: "13px" }}>
                  Hiện chưa có kho hoạt động nào trong hệ thống.
                </p>
              ) : (
                availability.warehouses.map((wh) => (
                  <div
                    key={wh.warehouse_id}
                    style={{
                      border: "1px solid var(--orders-card-border)",
                      borderRadius: "10px",
                      padding: "14px",
                      marginBottom: "12px",
                      background: "var(--surface)",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: "8px",
                      }}
                    >
                      <strong>
                        {wh.warehouse_code} — {wh.warehouse_name}
                      </strong>
                      <span className="role-pill">
                        {AVAILABILITY_LABELS[wh.status]}
                      </span>
                    </div>

                    <table
                      style={{
                        width: "100%",
                        borderCollapse: "collapse",
                        fontSize: "12px",
                      }}
                    >
                      <thead>
                        <tr
                          style={{
                            borderBottom: "1px solid var(--orders-divider)",
                            textAlign: "left",
                          }}
                        >
                          <th style={{ padding: "6px" }}>Mã SP</th>
                          <th style={{ padding: "6px" }}>Tên SP</th>
                          <th style={{ padding: "6px" }}>Đơn vị</th>
                          <th style={{ padding: "6px", textAlign: "right" }}>
                            Cần
                          </th>
                          <th style={{ padding: "6px", textAlign: "right" }}>
                            Tồn hiện tại
                          </th>
                          <th style={{ padding: "6px", textAlign: "right" }}>
                            Số lượng thiếu
                          </th>
                          <th style={{ padding: "6px" }}>Kết luận dòng</th>
                        </tr>
                      </thead>
                      <tbody>
                        {wh.items.map((item) => (
                          <tr
                            key={item.product_code}
                            style={{ borderBottom: "1px solid var(--orders-row-divider-subtle)" }}
                          >
                            <td style={{ padding: "6px", fontWeight: 700 }}>
                              {item.product_code}
                            </td>
                            <td style={{ padding: "6px" }}>
                              {item.product_name}
                            </td>
                            <td style={{ padding: "6px" }}>
                              {UNIT_LABELS[item.unit]}
                            </td>
                            <td style={{ padding: "6px", textAlign: "right" }}>
                              {item.required_quantity}
                            </td>
                            <td style={{ padding: "6px", textAlign: "right" }}>
                              {item.available_quantity === null
                                ? "Chưa có dữ liệu (UNKNOWN)"
                                : item.available_quantity}
                            </td>
                            <td style={{ padding: "6px", textAlign: "right" }}>
                              {item.shortage_quantity === null
                                ? "—"
                                : item.shortage_quantity}
                            </td>
                            <td style={{ padding: "6px", fontWeight: 700 }}>
                              {AVAILABILITY_LABELS[item.status]}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
