import React, { useCallback, useEffect, useState, type FormEvent } from "react";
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
} from "./orders-api";

interface FormItemRow {
  product_id: string;
  quantity: string;
}

export function OrdersPage({
  role,
  onNavigateImports,
}: {
  role: Role;
  onNavigateImports?: () => void;
}) {
  const isCoordinator = role === "COORDINATOR";
  const canCheckAvailability =
    role === "COORDINATOR" || role === "WAREHOUSE_STAFF";

  const [orders, setOrders] = useState<OrderListItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalItems, setTotalItems] = useState(0);
  const [statusFilter, setStatusFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState("");

  const [selectedOrder, setSelectedOrder] = useState<OrderDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [actionNotice, setActionNotice] = useState("");
  const [actionBusy, setActionBusy] = useState(false);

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
      });
      setOrders(response.items);
      setTotalPages(response.pagination.total_pages);
      setTotalItems(response.pagination.total_items);
    } catch (err) {
      setListError(
        err instanceof Error
          ? `${err.message} (Chức năng này đang được phát triển và kết nối dữ liệu từ máy chủ.)`
          : "Không thể tải danh sách đơn hàng (chức năng này đang được phát triển).",
      );
    } finally {
      setLoadingList(false);
    }
  }, [page, statusFilter, appliedQuery]);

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
              : "Không thể tải danh sách sản phẩm.",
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
      const updated = await ordersApi.confirmOrder(orderId);
      setSelectedOrder(updated);
      setAvailability(null);
      setActionNotice(
        "Đã chuyển đơn hàng sang trạng thái CONFIRMED (không tự giữ hoặc trừ tồn kho).",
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
      const updated = await ordersApi.cancelOrder(orderId);
      setSelectedOrder(updated);
      setActionNotice("Đơn hàng đã chuyển sang trạng thái CANCELLED.");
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
        err instanceof Error ? err.message : "Không thể lấy mã gợi ý.",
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
      if (formMode === "create") {
        const created = await ordersApi.createOrder({
          order_code: formOrderCode,
          recipient_name: formRecipient,
          delivery_address: formAddress,
          items: parsedItems,
        });
        setSelectedOrder(created);
        setAvailability(null);
        setFormMode("closed");
        setActionNotice("Đã tạo đơn hàng nháp (DRAFT) thành công.");
        await fetchOrders();
      } else if (formMode === "edit" && selectedOrder) {
        const updated = await ordersApi.updateOrder(selectedOrder.id, {
          order_code: formOrderCode,
          recipient_name: formRecipient,
          delivery_address: formAddress,
          items: parsedItems,
        });
        setSelectedOrder(updated);
        setAvailability(null);
        setFormMode("closed");
        setActionNotice(
          "Đã lưu thay đổi đơn hàng. Kết quả kiểm tra khả năng đáp ứng cũ đã được xóa để tính lại.",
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
  }

  return (
    <div className="orders-workspace">
      <div className="content-head">
        <div>
          <div className="eyebrow pink">
            <span className="dot" /> QUẢN LÝ ĐƠN HÀNG · WBS 1.7 & 1.9
          </div>
          <h1>Đơn hàng</h1>
          <p>
            {isCoordinator
              ? "Tạo đơn nháp, xác nhận, chỉnh sửa, hủy đơn và kiểm tra khả năng đáp ứng theo từng kho."
              : role === "WAREHOUSE_STAFF"
                ? "Tra cứu thông tin đơn hàng tối thiểu và kiểm chứng khả năng đáp ứng tại các kho hoạt động."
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
                : `Chỉnh sửa đơn hàng ${selectedOrder?.order_code ?? ""}`}
            </h2>
            <button
              type="button"
              className="logout-button"
              onClick={() => setFormMode("closed")}
            >
              Đóng
            </button>
          </div>

          {formError && (
            <div className="form-error" role="alert">
              {formError}
            </div>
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
                    onChange={(e) => setFormOrderCode(e.target.value)}
                    placeholder="Ví dụ: dh-20261102-001"
                    required
                    maxLength={50}
                    style={{
                      flex: 1,
                      height: "40px",
                      padding: "0 12px",
                      borderRadius: "8px",
                      border: "1px solid #e4d6de",
                    }}
                  />
                  <button
                    type="button"
                    className="logout-button"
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
                  style={{
                    width: "100%",
                    height: "40px",
                    padding: "0 12px",
                    borderRadius: "8px",
                    border: "1px solid #e4d6de",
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
                  border: "1px solid #e4d6de",
                }}
              />
            </div>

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
                    gridTemplateColumns: "1fr 140px auto",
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
                        copy[idx] = { ...row, product_id: e.target.value };
                        setFormItems(copy);
                      }}
                      required
                      style={{
                        height: "40px",
                        padding: "0 10px",
                        borderRadius: "8px",
                        border: "1px solid #e4d6de",
                        background: "#fff",
                      }}
                    >
                      <option value="">-- Chọn sản phẩm --</option>
                      {catalogProducts.map((p) => (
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
                        copy[idx] = { ...row, product_id: e.target.value };
                        setFormItems(copy);
                      }}
                      placeholder="Nhập UUID sản phẩm (product_id)"
                      required
                      style={{
                        height: "40px",
                        padding: "0 12px",
                        borderRadius: "8px",
                        border: "1px solid #e4d6de",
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
                      border: "1px solid #e4d6de",
                    }}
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

            <button
              type="submit"
              className="primary-button"
              disabled={formBusy}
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
              border: "1px solid #e4d6de",
              background: "#fff",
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
              border: "1px solid #e4d6de",
            }}
          />

          <button type="submit" className="logout-button">
            Tìm kiếm
          </button>
          <button
            type="button"
            className="logout-button"
            onClick={() => void fetchOrders()}
          >
            Làm mới ↻
          </button>
          <span style={{ fontSize: "12px", color: "#756875" }}>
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
                    borderBottom: "1px solid #e7d8e0",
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
                    style={{ borderBottom: "1px solid #f2e6ec" }}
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
              {canCheckAvailability && (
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

              {isCoordinator && selectedOrder.status === "DRAFT" && (
                <button
                  type="button"
                  className="logout-button"
                  disabled={actionBusy}
                  onClick={() => void handleConfirmOrder(selectedOrder.id)}
                >
                  ✓ Xác nhận đơn (CONFIRM)
                </button>
              )}

              {isCoordinator && selectedOrder.status !== "CANCELLED" && (
                <>
                  <button
                    type="button"
                    className="logout-button"
                    disabled={actionBusy}
                    onClick={() => openEditForm(selectedOrder)}
                  >
                    ✎ Sửa đơn
                  </button>
                  <button
                    type="button"
                    className="logout-button"
                    disabled={actionBusy}
                    onClick={() => void handleCancelOrder(selectedOrder.id)}
                  >
                    ✕ Hủy đơn (CANCEL)
                  </button>
                </>
              )}
            </div>
          </div>

          {isCoordinatorOrder(selectedOrder, role) && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: "12px",
                padding: "12px",
                background: "#f9ecf2",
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
              <div>
                <strong>Xác nhận lúc:</strong>{" "}
                {formatVnDateTime(selectedOrder.confirmed_at)}
              </div>
              <div>
                <strong>Hủy lúc:</strong>{" "}
                {formatVnDateTime(selectedOrder.cancelled_at)}
              </div>
            </div>
          )}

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
                    borderBottom: "1px solid #e7d8e0",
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
                    style={{ borderBottom: "1px solid #f2e6ec" }}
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
                borderTop: "1px solid #e7d8e0",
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
                <span style={{ fontSize: "11px", color: "#756875" }}>
                  Tính lúc: {formatVnDateTime(availability.calculated_at)} · Giữ
                  hàng: Không (chỉ đọc)
                </span>
              </div>
              <p style={{ fontSize: "12px", marginTop: 0 }}>
                Lưu ý: Kết quả được tính trực tiếp từ tồn kho hiện tại, không tự
                cộng gộp nhiều kho và không giữ hoặc trừ tồn kho.
              </p>

              {availability.warehouses.length === 0 ? (
                <p style={{ fontSize: "13px" }}>
                  Hiện chưa có kho hoạt động nào trong hệ thống.
                </p>
              ) : (
                availability.warehouses.map((wh) => (
                  <div
                    key={wh.warehouse_id}
                    style={{
                      border: "1px solid #ecdee6",
                      borderRadius: "10px",
                      padding: "14px",
                      marginBottom: "12px",
                      background: "#fff",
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
                            borderBottom: "1px solid #e7d8e0",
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
                            style={{ borderBottom: "1px solid #f6edf1" }}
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
