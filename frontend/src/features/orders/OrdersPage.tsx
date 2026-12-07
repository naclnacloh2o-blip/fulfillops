import React, {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";
import type { Role } from "../auth/auth-api";
import {
  EmptyState,
  LOT_STATUS_LABELS,
  ORDER_SOURCE_LABELS,
  OUTCOME_LABELS,
  SHIPMENT_STATUS_LABELS,
  StatusBadge,
} from "../../shared/ui/ops-ui";
import {
  AVAILABILITY_LABELS,
  formatVnDateTime,
  formatVnd,
  isCoordinatorOrder,
  ORDER_STATUS_LABELS,
  ordersApi,
  UNIT_LABELS,
  type CatalogProductOption,
  type OrderAuditItem,
  type OrderAvailability,
  type OrderDetail,
  type OrderFulfillmentProgress,
  type OrderListItem,
} from "./orders-api";

interface FormItemRow {
  product_id: string;
  quantity: string;
}

const PROGRESS_LABELS: Record<
  OrderFulfillmentProgress["fulfillment_status"],
  string
> = {
  CANCELLED: "Đã hủy",
  DELIVERED: "Đã giao đủ",
  IN_TRANSIT: "Đang vận chuyển",
  PARTIALLY_DELIVERED: "Đã giao một phần",
  EXCEPTION: "Có ngoại lệ",
  READY_FOR_TRANSPORT: "Chờ vận chuyển",
  PREPARING: "Đang xử lý tại kho",
  UNALLOCATED: "Chưa phân bổ",
};

const AUDIT_ACTION_LABELS: Record<string, string> = {
  ORDER_CREATED: "Khởi tạo đơn nháp",
  ORDER_UPDATED: "Cập nhật thông tin đơn",
  ORDER_CONFIRMED: "Xác nhận đơn hàng",
  ORDER_CANCELLED: "Hủy đơn hàng",
  DELIVERY_DEADLINE_UPDATED: "Điều chỉnh hạn giao đủ",
};

function toVietnamDateTimeInput(timestamp: string | null | undefined): string {
  if (!timestamp) return "";
  return new Date(new Date(timestamp).getTime() + 7 * 3600 * 1000)
    .toISOString()
    .slice(0, -1);
}

export function OrdersPage({
  role,
  onNavigateImports,
  carrierMode = false,
}: {
  role: Role;
  onNavigateImports?: () => void;
  carrierMode?: boolean;
}) {
  const isCoordinator = role === "COORDINATOR";
  const canCheckAvailability =
    role === "COORDINATOR" || role === "WAREHOUSE_STAFF";

  const [orders, setOrders] = useState<OrderListItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalItems, setTotalItems] = useState(0);
  const [statusFilter, setStatusFilter] = useState("");
  const [deadlineStatusFilter, setDeadlineStatusFilter] = useState("");
  const [deadlineSort, setDeadlineSort] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const initialBatchFilter =
    new URLSearchParams(window.location.search).get("import_batch_id") ?? "";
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
  const [deadline, setDeadline] = useState("");
  const [deadlineReason, setDeadlineReason] = useState("Cập nhật hạn giao đủ");
  const [progress, setProgress] = useState<OrderFulfillmentProgress | null>(
    null,
  );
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
  const [formRecipient, setFormRecipient] = useState("");
  const [formAddress, setFormAddress] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formDeliveryTime, setFormDeliveryTime] = useState("");
  const [formItems, setFormItems] = useState<FormItemRow[]>([
    { product_id: "", quantity: "1" },
  ]);
  const [formError, setFormError] = useState("");
  const [formBusy, setFormBusy] = useState(false);
  const [catalogProducts, setCatalogProducts] = useState<
    CatalogProductOption[]
  >([]);
  const [catalogError, setCatalogError] = useState("");

  const fetchOrders = useCallback(async () => {
    setLoadingList(true);
    setListError("");
    try {
      const response = await ordersApi.listOrders({
        page,
        page_size: 20,
        status: statusFilter || undefined,
        q: appliedQuery || undefined,
        import_batch_id: isCoordinator ? batchFilter || undefined : undefined,
        ...(carrierMode && isCoordinator
          ? {
              delivery_deadline_status: deadlineStatusFilter,
              sort: deadlineSort,
            }
          : {}),
      });
      setOrders(response.items);
      setTotalPages(response.pagination.total_pages);
      setTotalItems(response.pagination.total_items);
    } catch (err) {
      setListError(
        err instanceof Error
          ? err.message
          : "Không thể tải danh sách đơn hàng.",
      );
    } finally {
      setLoadingList(false);
    }
  }, [
    page,
    statusFilter,
    appliedQuery,
    batchFilter,
    isCoordinator,
    carrierMode,
    deadlineStatusFilter,
    deadlineSort,
  ]);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    if (isCoordinator) {
      void ordersApi
        .listCatalogProducts()
        .then(setCatalogProducts)
        .catch((err: unknown) => {
          setCatalogError(
            err instanceof Error
              ? err.message
              : "Không thể tải danh mục sản phẩm.",
          );
        });
    }
  }, [isCoordinator]);

  async function openOrderDetail(id: string) {
    setLoadingDetail(true);
    setDetailError("");
    setActionNotice("");
    setAvailability(null);
    setFormMode("closed");
    setAuditItems(null);
    setCancelReason("");
    setProgress(null);
    try {
      const detail = await ordersApi.getOrder(id);
      setSelectedOrder(detail);
      if (isCoordinatorOrder(detail, role))
        setDeadline(
          toVietnamDateTimeInput(detail.expected_delivery_at).slice(0, 16),
        );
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
      if (
        carrierMode &&
        selectedOrder &&
        isCoordinatorOrder(selectedOrder, role)
      ) {
        setProgress({
          order_id: selectedOrder.id,
          status: selectedOrder.status,
          fulfillment_status:
            selectedOrder.fulfillment_outcome === "DELIVERED"
              ? "DELIVERED"
              : selectedOrder.has_unresolved_failure
                ? "EXCEPTION"
                : "PREPARING",
          items: selectedOrder.items.map((item) => ({
            order_item_id: item.id,
            product_code: item.product_code_snapshot,
            ordered_quantity:
              item.delivery_progress?.ordered_quantity ?? item.quantity,
            delivered_quantity: item.delivery_progress?.delivered_quantity ?? 0,
          })),
        });
      } else {
        setProgress(await ordersApi.getFulfillmentProgress(orderId));
      }
    } catch (err) {
      setDetailError(
        err instanceof Error ? err.message : "Không thể đọc tiến độ đơn hàng.",
      );
    } finally {
      setActionBusy(false);
    }
  }

  async function handleDeadline(order: OrderDetail) {
    if (
      !isCoordinatorOrder(order, role) ||
      order.version === undefined ||
      !deadline ||
      !deadlineReason.trim()
    )
      return;
    setActionBusy(true);
    setDetailError("");
    try {
      const updated = await ordersApi.updateDeliveryDeadline(order.id, {
        expected_version: order.version,
        expected_delivery_at: new Date(`${deadline}:00+07:00`).toISOString(),
        reason: deadlineReason.trim(),
      });
      setSelectedOrder(updated);
      setActionNotice("Đã cập nhật hạn giao đủ và ghi nhận vào nhật ký đơn.");
      await fetchOrders();
    } catch (err) {
      setDetailError(
        err instanceof Error
          ? err.message
          : "Không thể cập nhật hạn giao đủ.",
      );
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
    } catch (err) {
      setDetailError(
        err instanceof Error
          ? err.message
          : "Không thể kiểm tra khả năng đáp ứng tồn kho.",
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
      const updated = await ordersApi.confirmOrder(orderId);
      setSelectedOrder(updated);
      setAvailability(null);
      setActionNotice(
        "Đã xác nhận đơn hàng. Tồn kho sẽ được giữ khi duyệt phương án phân bổ kho.",
      );
      await fetchOrders();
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
      setActionNotice("Đã hủy đơn hàng thành công.");
      setCancelReason("");
      await fetchOrders();
    } catch (err) {
      setDetailError(
        err instanceof Error ? err.message : "Không thể hủy đơn hàng.",
      );
    } finally {
      setActionBusy(false);
    }
  }

  async function openCreateForm() {
    setFormMode("create");
    setFormError("");
    setActionNotice("");
    setFormRecipient("");
    setFormAddress("");
    setFormPhone("");
    setFormDeliveryTime("");
    const activeFirst = catalogProducts.find((p) => p.active);
    setFormItems([
      { product_id: activeFirst ? activeFirst.id : "", quantity: "1" },
    ]);
    try {
      const suggested = await ordersApi.suggestCode();
      setFormOrderCode(suggested.order_code);
    } catch {
      setFormOrderCode("");
    }
  }

  function openEditForm(order: OrderDetail) {
    if (!isCoordinatorOrder(order, role)) return;
    setFormMode("edit");
    setFormError("");
    setActionNotice("");
    setFormOrderCode(order.order_code);
    setFormRecipient(order.recipient_name);
    setFormAddress(order.delivery_address);
    setFormPhone(order.recipient_phone ?? "");
    setFormDeliveryTime(toVietnamDateTimeInput(order.expected_delivery_at));
    setFormItems(
      order.items.map((item) => ({
        product_id: item.product_id,
        quantity: String(item.quantity),
      })),
    );
  }

  async function handleSuggestCode() {
    try {
      const suggested = await ordersApi.suggestCode();
      setFormOrderCode(suggested.order_code);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Không thể lấy mã đơn gợi ý.",
      );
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
      }));
      const deliveryMetadata = {
        recipient_phone: formPhone.trim() || null,
        expected_delivery_at: formDeliveryTime
          ? new Date(formDeliveryTime + "+07:00").toISOString()
          : null,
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
        setFormMode("closed");
        setActionNotice("Đã tạo đơn hàng nháp thành công.");
        await fetchOrders();
      } else if (formMode === "edit" && selectedOrder) {
        const updated = await ordersApi.updateOrder(selectedOrder.id, {
          order_code: formOrderCode,
          recipient_name: formRecipient,
          delivery_address: formAddress,
          ...deliveryMetadata,
          items: parsedItems,
          ...(isCoordinatorOrder(selectedOrder, role) &&
          selectedOrder.version !== undefined
            ? { expected_version: selectedOrder.version }
            : {}),
        });
        setSelectedOrder(updated);
        setProgress(null);
        setAvailability(null);
        setFormMode("closed");
        setActionNotice(
          "Đã lưu cập nhật đơn hàng. Vui lòng kiểm tra lại khả năng đáp ứng kho nếu số lượng thay đổi.",
        );
        await fetchOrders();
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
    setActionBusy(true);
    setDetailError("");
    try {
      const response = await ordersApi.getAudit(orderId, nextPage);
      setAuditItems(response.items);
      setAuditPage(response.pagination.page);
      setAuditTotalPages(Math.max(1, response.pagination.total_pages));
    } catch (err) {
      setDetailError(
        err instanceof Error
          ? err.message
          : "Không thể tải lịch sử thay đổi đơn hàng.",
      );
    } finally {
      setActionBusy(false);
    }
  }

  return (
    <div className="orders-workspace">
      <div className="content-head">
        <div>
          <div className="eyebrow">
            <span className="dot" /> QUẢN LÝ ĐƠN HÀNG B2B
          </div>
          <h1>Đơn hàng</h1>
          <p>
            {isCoordinator
              ? "Khởi tạo đơn hàng, đối chiếu khả năng đáp ứng tồn kho và giám sát tiến độ giao nhận."
              : role === "WAREHOUSE_STAFF"
                ? "Tra cứu quy cách mặt hàng trong đơn và đối chiếu khả năng đáp ứng tại các kho đang hoạt động."
                : "Tra cứu danh sách đơn hàng và số lượng hàng hóa cần kiểm đếm khi giao nhận."}
          </p>
        </div>
        {isCoordinator && (
          <div className="content-head__actions">
            <button
              type="button"
              className="primary-button compact"
              onClick={() => void openCreateForm()}
            >
              + Tạo đơn thủ công
            </button>
            {onNavigateImports && (
              <button
                type="button"
                className="secondary-button"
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
          className="ops-card"
          aria-label={
            formMode === "create" ? "Form tạo đơn hàng" : "Form sửa đơn hàng"
          }
        >
          <div className="ops-card__header">
            <div>
              <h2>
                {formMode === "create"
                  ? "Tạo đơn hàng nháp mới"
                  : `Chỉnh sửa đơn hàng ${selectedOrder?.order_code ?? ""}`}
              </h2>
              <p className="ops-card__desc">
                Điền thông tin điểm nhận và danh mục mặt hàng đặt mua; mỗi mặt
                hàng xuất hiện tối đa một dòng trong đơn.
              </p>
            </div>
            <button
              type="button"
              className="secondary-button"
              onClick={() => setFormMode("closed")}
            >
              Đóng biểu mẫu
            </button>
          </div>

          {formError && (
            <div className="form-error" role="alert">
              {formError}
            </div>
          )}

          <form onSubmit={(e) => void handleSubmitOrderForm(e)}>
            <div className="ops-card__body">
              <div className="ops-grid">
                <div>
                  <label htmlFor="order-code-input">Mã đơn hàng</label>
                  <div className="ops-input-group">
                    <input
                      id="order-code-input"
                      value={formOrderCode}
                      onChange={(e) => setFormOrderCode(e.target.value)}
                      placeholder="Ví dụ: dh-20261102-001"
                      required
                      maxLength={50}
                    />
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => void handleSuggestCode()}
                    >
                      Gợi ý mã
                    </button>
                  </div>
                </div>

                <label htmlFor="recipient-name-input">
                  Tên người nhận
                  <input
                    id="recipient-name-input"
                    value={formRecipient}
                    onChange={(e) => setFormRecipient(e.target.value)}
                    placeholder="Tên đại diện hoặc kho nhận"
                    required
                    maxLength={200}
                  />
                </label>

                <label>
                  Điện thoại người nhận
                  <input
                    type="tel"
                    maxLength={25}
                    placeholder="Ví dụ: 0901 234 567"
                    value={formPhone}
                    onChange={(event) => setFormPhone(event.target.value)}
                  />
                </label>

                <label
                  htmlFor="delivery-address-input"
                  className="ops-field--span-2"
                >
                  Địa chỉ giao hàng
                  <input
                    id="delivery-address-input"
                    value={formAddress}
                    onChange={(e) => setFormAddress(e.target.value)}
                    placeholder="Số nhà, đường, quận/huyện, tỉnh/thành phố"
                    required
                    maxLength={500}
                  />
                </label>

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
              </div>

              <div>
                <div className="ops-card__header">
                  <div>
                    <strong>Danh sách dòng hàng đặt</strong>
                    <p className="ops-card__desc">
                      Chọn mặt hàng đang kinh doanh và nhập số lượng nguyên
                      dương.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="secondary-button"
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
                  <p className="form-error" role="alert">
                    Không thể tải danh mục sản phẩm: {catalogError}
                  </p>
                )}

                {formItems.map((row, idx) => (
                  <div key={idx} className="order-line-row">
                    {catalogProducts.length > 0 ? (
                      <select
                        aria-label={`Sản phẩm dòng ${idx + 1}`}
                        value={row.product_id}
                        onChange={(e) => {
                          const copy = [...formItems];
                          copy[idx] = { ...row, product_id: e.target.value };
                          setFormItems(copy);
                        }}
                        required
                      >
                        <option value="">-- Chọn sản phẩm --</option>
                        {catalogProducts
                          .filter(
                            (p) =>
                              p.active ||
                              (formMode === "edit" && p.id === row.product_id),
                          )
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.product_code} — {p.name} ({UNIT_LABELS[p.unit]}{" "}
                              · {formatVnd(p.current_unit_price_vnd)}
                              {p.active ? "" : " · Ngừng kinh doanh"})
                            </option>
                          ))}
                      </select>
                    ) : (
                      <input
                        aria-label={`Mã định danh sản phẩm dòng ${idx + 1}`}
                        value={row.product_id}
                        onChange={(e) => {
                          const copy = [...formItems];
                          copy[idx] = { ...row, product_id: e.target.value };
                          setFormItems(copy);
                        }}
                        placeholder="Nhập mã định danh sản phẩm"
                        required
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
                    />

                    <button
                      type="button"
                      className="danger-button"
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
            </div>

            <div className="ops-card__footer">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setFormMode("closed")}
              >
                Hủy bỏ
              </button>
              <div className="ops-card__footer-end">
                <button
                  type="submit"
                  className="primary-button compact"
                  disabled={formBusy}
                >
                  {formBusy
                    ? "Đang lưu…"
                    : formMode === "create"
                      ? "Lưu đơn nháp"
                      : "Lưu cập nhật đơn"}
                </button>
              </div>
            </div>
          </form>
        </section>
      )}

      <section className="ops-card">
        <div className="ops-card__header">
          <div>
            <h2>Danh sách đơn hàng</h2>
            <p className="ops-card__desc">
              Tra cứu theo mã đơn, người nhận, trạng thái xử lý hoặc lô nhập
              CSV.
            </p>
          </div>
          <StatusBadge
            tone="neutral"
            label={`Tổng cộng: ${totalItems} đơn`}
          />
        </div>

        <form onSubmit={handleSearchSubmit}>
          <div className="ops-grid">
            <label>
              Trạng thái đơn
              <select
                aria-label="Lọc theo trạng thái"
                value={statusFilter}
                onChange={(e) => {
                  setPage(1);
                  setStatusFilter(e.target.value);
                }}
              >
                <option value="">Tất cả trạng thái</option>
                <option value="DRAFT">Nháp</option>
                <option value="CONFIRMED">Đã xác nhận</option>
                <option value="CANCELLED">Đã hủy</option>
              </select>
            </label>

            <label className={isCoordinator ? "" : "ops-field--span-2"}>
              Từ khóa tìm kiếm
              <input
                aria-label="Tìm kiếm đơn hàng"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={
                  isCoordinator
                    ? "Mã đơn hoặc tên người nhận…"
                    : "Nhập mã đơn hàng…"
                }
                maxLength={200}
              />
            </label>

            {isCoordinator && (
              <label>
                Mã lô nhập CSV
                <input
                  aria-label="Lọc theo mã lô CSV"
                  value={batchInput}
                  onChange={(e) => setBatchInput(e.target.value)}
                  placeholder="Nhập mã lô CSV cần lọc"
                />
              </label>
            )}

            {carrierMode && isCoordinator && (
              <>
                <label>
                  Tình trạng hạn giao
                  <select
                    aria-label="Tình trạng hạn giao đủ"
                    value={deadlineStatusFilter}
                    onChange={(event) => {
                      setPage(1);
                      setDeadlineStatusFilter(event.target.value);
                    }}
                  >
                    <option value="">Tất cả hạn giao</option>
                    <option value="UNSET">Chưa đặt hạn</option>
                    <option value="ON_TIME">Còn hạn</option>
                    <option value="OVERDUE">Quá hạn</option>
                    <option value="RESOLVED">Đã xử lý</option>
                  </select>
                </label>
                <label>
                  Thứ tự ưu tiên
                  <select
                    aria-label="Sắp xếp theo hạn giao đủ"
                    value={deadlineSort}
                    onChange={(event) => {
                      setPage(1);
                      setDeadlineSort(event.target.value);
                    }}
                  >
                    <option value="">Tạo gần nhất</option>
                    <option value="expected_delivery_at_asc">
                      Hạn giao sớm trước
                    </option>
                    <option value="expected_delivery_at_desc">
                      Hạn giao muộn trước
                    </option>
                  </select>
                </label>
              </>
            )}
          </div>

          <div className="ops-card__footer">
            <div className="badge-group">
              {isCoordinator && batchFilter && (
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => {
                    setBatchInput("");
                    setBatchFilter("");
                    setPage(1);
                    window.history.replaceState(null, "", "/orders");
                  }}
                >
                  Xóa lọc lô CSV
                </button>
              )}
              <button
                type="button"
                className="secondary-button"
                onClick={() => void fetchOrders()}
              >
                Làm mới ↻
              </button>
            </div>
            <div className="ops-card__footer-end">
              <button type="submit" className="primary-button compact">
                Tìm kiếm
              </button>
            </div>
          </div>
        </form>

        {listError && (
          <div className="form-error" role="alert">
            {listError}
          </div>
        )}

        <div style={{ marginTop: "16px" }}>
          {loadingList ? (
            <p className="field-hint">Đang tải danh sách đơn hàng…</p>
          ) : orders.length === 0 ? (
            <EmptyState
              title="Chưa có đơn hàng phù hợp"
              description="Thử xóa điều kiện lọc hiện tại hoặc tạo đơn hàng mới để bắt đầu xử lý."
            />
          ) : (
            <div className="table-scroll">
              <table className="management-table">
                <thead>
                  <tr>
                    <th scope="col">Mã đơn</th>
                    <th scope="col">Trạng thái</th>
                    <th scope="col">Số mặt hàng</th>
                    {carrierMode && isCoordinator && (
                      <>
                        <th scope="col">Tiến độ giao</th>
                        <th scope="col">Cảnh báo / ngoại lệ</th>
                      </>
                    )}
                    {isCoordinator && (
                      <>
                        <th scope="col">Người nhận</th>
                        <th scope="col">Địa chỉ giao</th>
                        <th scope="col" className="num-col">
                          Tổng giá trị
                        </th>
                        <th scope="col">Thời điểm tạo</th>
                      </>
                    )}
                    <th scope="col" className="num-col">
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((item) => {
                    const exceptions: Array<{
                      label: string;
                      tone: "warning" | "danger" | "neutral";
                    }> = [];
                    if (item.allocation_shortage === true)
                      exceptions.push({
                        label: "Thiếu tồn khả dụng",
                        tone: "danger",
                      });
                    else if (item.allocation_shortage === null)
                      exceptions.push({
                        label: "Chưa rõ tồn",
                        tone: "neutral",
                      });
                    if (item.delivery_deadline_status === "UNSET")
                      exceptions.push({
                        label: "Chưa đặt hạn",
                        tone: "neutral",
                      });
                    else if (item.delivery_overdue)
                      exceptions.push({
                        label: "Quá hạn giao",
                        tone: "warning",
                      });
                    if (item.has_unresolved_failure)
                      exceptions.push({
                        label: "Lỗi chưa đối soát",
                        tone: "danger",
                      });
                    if (item.has_pending_recall)
                      exceptions.push({
                        label: "Chờ thu hồi",
                        tone: "warning",
                      });

                    const outcomeText = item.fulfillment_outcome
                      ? (OUTCOME_LABELS[item.fulfillment_outcome] ??
                        item.fulfillment_outcome)
                      : "Đang xử lý";

                    return (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.order_code}</strong>
                        </td>
                        <td>
                          <StatusBadge
                            status={item.status}
                            label={ORDER_STATUS_LABELS[item.status]}
                          />
                        </td>
                        <td>{item.item_type_count} loại</td>
                        {carrierMode && isCoordinator && (
                          <>
                            <td>
                              <StatusBadge
                                status={item.fulfillment_outcome ?? "PREPARING"}
                                label={`${outcomeText}${item.short_item_count ? ` · thiếu ${item.short_item_count} dòng` : ""}`}
                              />
                            </td>
                            <td>
                              {exceptions.length === 0 ? (
                                "—"
                              ) : (
                                <span className="badge-group">
                                  {exceptions.map((ex) => (
                                    <StatusBadge
                                      key={ex.label}
                                      tone={ex.tone}
                                      label={ex.label}
                                    />
                                  ))}
                                </span>
                              )}
                            </td>
                          </>
                        )}
                        {isCoordinator && (
                          <>
                            <td>{item.recipient_name}</td>
                            <td>{item.delivery_address}</td>
                            <td className="num-col">
                              <strong>{formatVnd(item.order_total_vnd)}</strong>
                            </td>
                            <td>{formatVnDateTime(item.created_at)}</td>
                          </>
                        )}
                        <td className="num-col">
                          <button
                            type="button"
                            className="secondary-button"
                            onClick={() => void openOrderDetail(item.id)}
                          >
                            Chi tiết
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {totalPages > 1 && (
          <div className="pagination">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              ← Trang trước
            </button>
            <span>
              Trang {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Trang sau →
            </button>
          </div>
        )}
      </section>

      {loadingDetail && (
        <section className="ops-card">
          <p className="field-hint">Đang tải chi tiết đơn hàng…</p>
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
        <section className="ops-card" aria-label="Chi tiết đơn hàng">
          <div className="ops-card__header">
            <div>
              <span className="eyebrow">HỒ SƠ ĐƠN HÀNG</span>
              <h2 style={{ marginTop: "6px" }}>
                Mã đơn: {selectedOrder.order_code}{" "}
                <StatusBadge
                  status={selectedOrder.status}
                  label={ORDER_STATUS_LABELS[selectedOrder.status]}
                />
              </h2>
              <p className="ops-card__desc">
                Gồm {selectedOrder.item_type_count} loại mặt hàng
                {isCoordinatorOrder(selectedOrder, role)
                  ? ` · Tổng giá trị: ${formatVnd(selectedOrder.order_total_vnd)}`
                  : ""}
              </p>
            </div>

            <div className="content-head__actions">
              {canCheckAvailability && (
                <button
                  type="button"
                  className="secondary-button"
                  disabled={loadingAvailability}
                  onClick={() => void handleCheckAvailability(selectedOrder.id)}
                >
                  {loadingAvailability
                    ? "Đang kiểm tra tồn…"
                    : "Kiểm tra khả năng đáp ứng"}
                </button>
              )}
              {isCoordinator && selectedOrder.status !== "CANCELLED" && (
                <button
                  type="button"
                  className="secondary-button"
                  disabled={actionBusy}
                  onClick={() => openEditForm(selectedOrder)}
                >
                  Sửa đơn
                </button>
              )}
              {isCoordinator && (
                <button
                  type="button"
                  className="secondary-button"
                  disabled={actionBusy}
                  onClick={() => void handleLoadProgress(selectedOrder.id)}
                >
                  Tiến độ xử lý
                </button>
              )}
              {isCoordinator && (
                <button
                  type="button"
                  className="secondary-button"
                  disabled={actionBusy}
                  onClick={() => void handleLoadAudit(selectedOrder.id, 1)}
                >
                  Lịch sử thay đổi
                </button>
              )}
              {isCoordinator && selectedOrder.status === "DRAFT" && (
                <button
                  type="button"
                  className="primary-button compact"
                  disabled={actionBusy}
                  onClick={() => void handleConfirmOrder(selectedOrder.id)}
                >
                  Xác nhận đơn
                </button>
              )}
            </div>
          </div>

          <div className="ops-card__body">
            {isCoordinatorOrder(selectedOrder, role) && (
              <div className="meta-grid">
                <div>
                  <strong>Người nhận</strong>
                  {selectedOrder.recipient_name}
                </div>
                <div>
                  <strong>Địa chỉ giao hàng</strong>
                  {selectedOrder.delivery_address}
                </div>
                <div>
                  <strong>Điện thoại liên hệ</strong>
                  {selectedOrder.recipient_phone ?? "—"}
                </div>
                <div>
                  <strong>Hạn giao cam kết</strong>
                  {formatVnDateTime(selectedOrder.expected_delivery_at)}
                </div>
                <div>
                  <strong>Thời điểm xác nhận</strong>
                  {formatVnDateTime(selectedOrder.confirmed_at)}
                </div>
                <div>
                  <strong>Thời điểm hủy</strong>
                  {formatVnDateTime(selectedOrder.cancelled_at)}
                </div>
                <div>
                  <strong>Nguồn khởi tạo</strong>
                  {selectedOrder.source
                    ? (ORDER_SOURCE_LABELS[selectedOrder.source] ??
                      selectedOrder.source)
                    : "—"}
                </div>
                <div>
                  <strong>Mã lô CSV</strong>
                  {selectedOrder.import_batch_id ?? "—"}
                </div>
                <div>
                  <strong>Phiên bản đối soát</strong>
                  {selectedOrder.version !== undefined
                    ? `#${selectedOrder.version}`
                    : "—"}
                </div>
                <div>
                  <strong>Cập nhật gần nhất bởi</strong>
                  {selectedOrder.updated_by ?? "—"}
                </div>
                <div>
                  <strong>Người xác nhận</strong>
                  {selectedOrder.confirmed_by ?? "—"}
                </div>
                {selectedOrder.cancelled_at && (
                  <>
                    <div>
                      <strong>Người hủy đơn</strong>
                      {selectedOrder.cancelled_by ?? "—"}
                    </div>
                    <div>
                      <strong>Lý do hủy</strong>
                      {selectedOrder.cancel_reason ?? "—"}
                    </div>
                  </>
                )}
              </div>
            )}

            {carrierMode &&
              isCoordinatorOrder(selectedOrder, role) &&
              selectedOrder.status !== "CANCELLED" && (
                <div className="ops-grid">
                  <label>
                    Hạn giao đủ (giờ Việt Nam)
                    <input
                      aria-label="Hạn giao đủ"
                      type="datetime-local"
                      value={deadline}
                      onChange={(e) => setDeadline(e.target.value)}
                    />
                  </label>
                  <label>
                    Lý do điều chỉnh hạn giao
                    <input
                      aria-label="Lý do đổi hạn giao"
                      value={deadlineReason}
                      maxLength={500}
                      onChange={(e) => setDeadlineReason(e.target.value)}
                    />
                  </label>
                  <div>
                    <button
                      type="button"
                      className="primary-button compact"
                      disabled={actionBusy || !deadline}
                      onClick={() => void handleDeadline(selectedOrder)}
                    >
                      Lưu hạn giao đủ
                    </button>
                  </div>
                </div>
              )}

            {progress?.order_id === selectedOrder.id && (
              <div className="movement-list" role="status">
                <div className="badge-group" style={{ marginBottom: "8px" }}>
                  <h3 style={{ margin: 0 }}>
                    {PROGRESS_LABELS[progress.fulfillment_status]}
                  </h3>
                  <StatusBadge
                    status={progress.fulfillment_status}
                    label={PROGRESS_LABELS[progress.fulfillment_status]}
                  />
                </div>
                <ul>
                  {progress.items.map((item) => (
                    <li key={item.order_item_id}>
                      <strong>{item.product_code}</strong> · Đã giao{" "}
                      {item.delivered_quantity}/{item.ordered_quantity}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {carrierMode && isCoordinatorOrder(selectedOrder, role) && (
              <div className="movement-list">
                <h3>Tiến độ theo dòng</h3>
                {selectedOrder.items.map((item) => {
                  const value = item.delivery_progress;
                  return (
                    <article key={item.id}>
                      <strong>
                        {item.product_code_snapshot} ·{" "}
                        {item.product_name_snapshot}
                      </strong>
                      <span>
                        Đặt {value?.ordered_quantity ?? item.quantity} · Phân bổ{" "}
                        {value?.allocated_quantity ?? "—"} · Xuất{" "}
                        {value?.issued_quantity ?? "—"} · Chờ bàn giao{" "}
                        {value?.awaiting_handover_quantity ?? "—"} · Đang giao{" "}
                        {value?.delivering_quantity ?? "—"} · Đã giao{" "}
                        {value?.delivered_quantity ?? 0} · Còn thiếu{" "}
                        {value?.missing_quantity ?? item.quantity}
                      </span>
                      {((value?.failed_quantity ?? 0) > 0 ||
                        (value?.recall_pending_quantity ?? 0) > 0 ||
                        (value?.replacement_quantity ?? 0) > 0) && (
                        <small>
                          Lỗi giao chưa đối soát: {value?.failed_quantity ?? 0}{" "}
                          · Chờ thu hồi: {value?.recall_pending_quantity ?? 0} ·
                          Hoàn đủ điều kiện{" "}
                          {value?.eligible_returned_quantity ?? 0} · Không đủ
                          điều kiện {value?.ineligible_returned_quantity ?? 0} ·
                          Có thể phân bổ lại:{" "}
                          {value?.replacement_quantity ?? 0}
                        </small>
                      )}
                    </article>
                  );
                })}
              </div>
            )}

            {carrierMode &&
              isCoordinatorOrder(selectedOrder, role) &&
              selectedOrder.allocations?.map((lot) => {
                const product = (allocationItemId: string) => {
                  const itemId = lot.lines.find(
                    (line) => line.allocation_item_id === allocationItemId,
                  )?.order_item_id;
                  return (
                    selectedOrder.items.find((line) => line.id === itemId)
                      ?.product_code_snapshot ?? allocationItemId
                  );
                };
                return (
                  <details key={lot.id} className="fulfillment-task">
                    <summary>
                      {lot.retry_no ? `Lô giao lại #${lot.retry_no}` : "Lô gốc"}{" "}
                      · Kho {lot.warehouse_code} ·{" "}
                      <StatusBadge
                        status={lot.status}
                        label={LOT_STATUS_LABELS[lot.status] ?? lot.status}
                      />
                    </summary>
                    {lot.recall_requested_at && (
                      <p className="field-hint" style={{ marginTop: "8px" }}>
                        Yêu cầu thu hồi:{" "}
                        {formatVnDateTime(lot.recall_requested_at)} ·{" "}
                        {lot.recall_completed_at
                          ? `Đã đối soát ${formatVnDateTime(lot.recall_completed_at)}`
                          : "Đang chờ kho đối soát"}
                      </p>
                    )}
                    {lot.lines.some(
                      (line) => (line.recall_pending_quantity ?? 0) > 0,
                    ) && (
                      <p className="field-hint">
                        Chờ thu hồi:{" "}
                        {lot.lines
                          .filter(
                            (line) => (line.recall_pending_quantity ?? 0) > 0,
                          )
                          .map(
                            (line) =>
                              `${product(line.allocation_item_id)} (${line.recall_pending_quantity})`,
                          )
                          .join(" · ")}
                      </p>
                    )}
                    {lot.shipments.map((shipment) => (
                      <p key={shipment.id}>
                        Vận đơn <strong>{shipment.tracking_code}</strong> ·{" "}
                        {shipment.carrier_name} ·{" "}
                        <StatusBadge
                          status={shipment.status}
                          label={
                            SHIPMENT_STATUS_LABELS[shipment.status] ??
                            shipment.status
                          }
                        />
                      </p>
                    ))}
                    {lot.attempts.map((attempt) => (
                      <div key={attempt.id} style={{ marginTop: "8px" }}>
                        <strong>
                          Biên bản giao nhận (
                          {attempt.source === "DEMO_SERVICE"
                            ? "Đối tác vận chuyển"
                            : "Đội xe nội bộ"}
                          )
                        </strong>
                        <ul>
                          {attempt.lines.map((line) => (
                            <li key={line.allocation_item_id}>
                              {product(line.allocation_item_id)} ·{" "}
                              <StatusBadge
                                status={line.outcome}
                                label={
                                  OUTCOME_LABELS[line.outcome] ?? line.outcome
                                }
                              />{" "}
                              · Đã giao {line.delivered_quantity}
                              {line.reason ? ` · ${line.reason}` : ""}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                    {lot.receipts.map((receipt) => (
                      <div key={receipt.id} style={{ marginTop: "8px" }}>
                        <strong>
                          {receipt.pre_handover_recall
                            ? "Phiếu thu hồi trước bàn giao"
                            : "Phiếu nhập hoàn kho"}
                        </strong>
                        <ul>
                          {receipt.lines.map((line) => (
                            <li key={line.allocation_item_id}>
                              {product(line.allocation_item_id)} · Nhập lại{" "}
                              {line.eligible_quantity} · Không đạt{" "}
                              {line.not_eligible_quantity} · Thiếu/mất{" "}
                              {line.missing_quantity ?? 0}
                              {line.condition_reason
                                ? ` · ${line.condition_reason}`
                                : ""}
                              {line.evidence
                                ? ` · Chứng cứ: ${line.evidence}`
                                : ""}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </details>
                );
              })}

            {auditItems && (
              <div className="movement-list">
                <h3>Lịch sử thay đổi đơn hàng</h3>
                {auditItems.length === 0 ? (
                  <EmptyState
                    compact
                    title="Chưa có lịch sử thay đổi"
                    description="Mọi cập nhật trên đơn hàng sẽ được lưu vết tại đây."
                  />
                ) : (
                  auditItems.map((item) => (
                    <article key={item.id}>
                      <div className="badge-group">
                        <StatusBadge
                          tone="info"
                          label={
                            AUDIT_ACTION_LABELS[item.action] ?? "Cập nhật đơn"
                          }
                        />
                        <strong className="code-tag">{item.action}</strong>
                      </div>
                      <span>{item.reason ?? "Không ghi chú lý do"}</span>
                      <small>
                        {formatVnDateTime(item.created_at)} · Người thực hiện:{" "}
                        {item.actor_id}
                      </small>
                      <details>
                        <summary>Đối chiếu dữ liệu trước / sau</summary>
                        <pre>
                          {JSON.stringify(
                            {
                              before: item.before_state,
                              after: item.after_state,
                            },
                            null,
                            2,
                          )}
                        </pre>
                      </details>
                    </article>
                  ))
                )}
                <div className="pagination">
                  <button
                    disabled={auditPage <= 1}
                    onClick={() =>
                      void handleLoadAudit(selectedOrder.id, auditPage - 1)
                    }
                  >
                    ← Trang trước
                  </button>
                  <span>
                    Trang {auditPage}/{auditTotalPages}
                  </span>
                  <button
                    disabled={auditPage >= auditTotalPages}
                    onClick={() =>
                      void handleLoadAudit(selectedOrder.id, auditPage + 1)
                    }
                  >
                    Trang sau →
                  </button>
                </div>
              </div>
            )}

            <div>
              <h3 style={{ fontSize: "15px", margin: "8px 0 10px" }}>
                Chi tiết mặt hàng trong đơn
              </h3>
              <div className="table-scroll">
                <table className="management-table">
                  <thead>
                    <tr>
                      <th scope="col">Mã sản phẩm</th>
                      <th scope="col">Tên mặt hàng</th>
                      <th scope="col" className="num-col">
                        Số lượng đặt
                      </th>
                      <th scope="col">Đơn vị tính</th>
                      {isCoordinatorOrder(selectedOrder, role) && (
                        <>
                          <th scope="col" className="num-col">
                            Đơn giá chốt đơn
                          </th>
                          <th scope="col" className="num-col">
                            Khối lượng đơn vị (kg)
                          </th>
                          <th scope="col" className="num-col">
                            Thành tiền
                          </th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {selectedOrder.items.map((item, idx) => (
                      <tr key={`${item.product_code_snapshot}-${idx}`}>
                        <td>
                          <strong>{item.product_code_snapshot}</strong>
                        </td>
                        <td>{item.product_name_snapshot}</td>
                        <td className="num-col">
                          <strong>{item.quantity}</strong>
                        </td>
                        <td>{UNIT_LABELS[item.unit_snapshot]}</td>
                        {isCoordinatorOrder(selectedOrder, role) &&
                          "unit_price_vnd_snapshot" in item && (
                            <>
                              <td className="num-col">
                                {formatVnd(item.unit_price_vnd_snapshot)}
                              </td>
                              <td className="num-col">
                                {item.unit_weight_kg_snapshot ??
                                  "Chưa khai báo"}
                              </td>
                              <td className="num-col">
                                <strong>
                                  {formatVnd(item.line_total_vnd)}
                                </strong>
                              </td>
                            </>
                          )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {availability && (
              <div className="movement-list">
                <div className="ops-card__header">
                  <div>
                    <h3 style={{ margin: 0 }}>
                      Khả năng đáp ứng tồn kho theo từng điểm kho hoạt động
                    </h3>
                    <p className="ops-card__desc">
                      Số liệu chỉ đọc tại thời điểm{" "}
                      {formatVnDateTime(availability.calculated_at)}; chưa tự
                      giữ hoặc trừ tồn kho.
                    </p>
                  </div>
                </div>

                {availability.warehouses.length === 0 ? (
                  <EmptyState
                    compact
                    title="Chưa có kho hoạt động"
                    description="Cần kích hoạt ít nhất một kho để đối chiếu khả năng đáp ứng đơn hàng."
                  />
                ) : (
                  availability.warehouses.map((wh) => (
                    <div
                      key={wh.warehouse_id}
                      className="fulfillment-task"
                      style={{ background: "#ffffff" }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          marginBottom: "10px",
                          gap: "12px",
                          flexWrap: "wrap",
                        }}
                      >
                        <strong>
                          {wh.warehouse_code} — {wh.warehouse_name}
                        </strong>
                        <StatusBadge
                          status={wh.status}
                          label={AVAILABILITY_LABELS[wh.status]}
                        />
                      </div>

                      <div className="table-scroll">
                        <table className="management-table">
                          <thead>
                            <tr>
                              <th scope="col">Mã SP</th>
                              <th scope="col">Tên mặt hàng</th>
                              <th scope="col">Đơn vị</th>
                              <th scope="col" className="num-col">
                                Yêu cầu
                              </th>
                              <th scope="col" className="num-col">
                                Khả dụng tại kho
                              </th>
                              <th scope="col" className="num-col">
                                Còn thiếu
                              </th>
                              <th scope="col">Đánh giá</th>
                            </tr>
                          </thead>
                          <tbody>
                            {wh.items.map((item) => (
                              <tr key={item.product_code}>
                                <td>
                                  <strong>{item.product_code}</strong>
                                </td>
                                <td>{item.product_name}</td>
                                <td>{UNIT_LABELS[item.unit]}</td>
                                <td className="num-col">
                                  {item.required_quantity}
                                </td>
                                <td className="num-col">
                                  {item.available_quantity === null
                                    ? "Chưa khai báo tồn"
                                    : item.available_quantity}
                                </td>
                                <td className="num-col">
                                  {item.shortage_quantity === null
                                    ? "—"
                                    : item.shortage_quantity}
                                </td>
                                <td>
                                  <StatusBadge
                                    status={item.status}
                                    label={AVAILABILITY_LABELS[item.status]}
                                  />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {isCoordinator && selectedOrder.status !== "CANCELLED" && (
              <div className="exception-panel">
                <div className="exception-panel__head">
                  <strong>Thao tác rủi ro · Hủy đơn hàng</strong>
                  <p>
                    Chỉ hủy đơn khi khách hàng yêu cầu hoặc không còn khả năng
                    cung ứng. Đơn đã hủy không thể khôi phục lại.
                  </p>
                </div>
                <div className="ops-grid ops-grid--2">
                  <label>
                    Lý do hủy đơn (khuyến nghị ghi rõ)
                    <input
                      aria-label="Lý do hủy"
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder="Ví dụ: Khách hàng đổi kế hoạch nhận hàng"
                      maxLength={500}
                    />
                  </label>
                  <div className="exception-panel__actions">
                    <button
                      type="button"
                      className="danger-button"
                      disabled={actionBusy}
                      onClick={() => void handleCancelOrder(selectedOrder.id)}
                    >
                      Hủy đơn
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
