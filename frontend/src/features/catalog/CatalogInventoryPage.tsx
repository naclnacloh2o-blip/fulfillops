import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import type { Role } from "../auth/auth-api";
import { ApiError } from "../../shared/api/client";
import {
  EmptyState,
  MOVEMENT_TYPE_LABELS,
  StatusBadge,
} from "../../shared/ui/ops-ui";
import {
  formatVnd,
  formatVnDateTime,
  UNIT_LABELS,
  type ProductUnit,
} from "../orders/orders-api";
import {
  catalogApi,
  type InventoryItem,
  type InventoryMovement,
  type Product,
  type Warehouse,
} from "./catalog-api";

const emptyProduct = {
  product_code: "",
  name: "",
  unit: "cai",
  current_unit_price_vnd: "",
  unit_weight_kg: "",
};
const emptyWarehouse = { warehouse_code: "", name: "", address: "" };
const emptyMovementFilters = { movementType: "", from: "", to: "" };
type MovementFilters = typeof emptyMovementFilters;

function movementDateBoundary(value: string, inclusiveEnd: boolean) {
  const midnight = new Date(`${value}T00:00:00+07:00`).getTime();
  return new Date(
    midnight + (inclusiveEnd ? 24 * 60 * 60 * 1000 : 0),
  ).toISOString();
}

function errorText(error: unknown, fallback: string) {
  if (!(error instanceof Error)) return fallback;
  if (!(error instanceof ApiError) || !error.details) return error.message;
  const details = Array.isArray(error.details)
    ? error.details
    : [error.details];
  const locations = details.map((detail) => {
    if (!detail || typeof detail !== "object") return String(detail);
    const item = detail as {
      field?: unknown;
      path?: unknown;
      message?: unknown;
      reason?: unknown;
    };
    const field =
      typeof item.field === "string"
        ? item.field
        : Array.isArray(item.path)
          ? item.path.join(".")
          : "dữ liệu";
    const message =
      typeof item.message === "string"
        ? item.message
        : typeof item.reason === "string"
          ? item.reason
          : "không hợp lệ";
    return `${field}: ${message}`;
  });
  return `${error.message} (${locations.join("; ")})`;
}

export function CatalogInventoryPage({
  mode,
  role,
}: {
  mode: "products" | "inventory";
  role: Role;
}) {
  const coordinator = role === "COORDINATOR";
  const [products, setProducts] = useState<Product[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [warehouseSearch, setWarehouseSearch] = useState("");
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [productForm, setProductForm] = useState<typeof emptyProduct | null>(
    null,
  );
  const [editProductId, setEditProductId] = useState<string | null>(null);
  const [warehouseForm, setWarehouseForm] = useState<
    typeof emptyWarehouse | null
  >(null);
  const [editWarehouseId, setEditWarehouseId] = useState<string | null>(null);
  const [movements, setMovements] = useState<InventoryMovement[] | null>(null);
  const [movementLoadFailed, setMovementLoadFailed] = useState(false);
  const [movementPage, setMovementPage] = useState(1);
  const [movementTotalPages, setMovementTotalPages] = useState(1);
  const [movementFilters, setMovementFilters] =
    useState<MovementFilters>(emptyMovementFilters);
  const [appliedMovementFilters, setAppliedMovementFilters] =
    useState<MovementFilters>(emptyMovementFilters);
  const [loadedPair, setLoadedPair] = useState<{
    key: string;
    item: InventoryItem | null;
  } | null>(null);
  const [pairLoading, setPairLoading] = useState(false);

  const selectedProduct = products.find((item) => item.id === productId);
  const productCode = selectedProduct?.product_code;
  const pairKey = warehouseId + "/" + productId;
  const pairReady = loadedPair?.key === pairKey;
  const pairInventory = pairReady ? loadedPair.item : null;

  async function updateProductWithWarning(id: string, payload: Partial<Product>) {
    try { return await catalogApi.updateProduct(id, payload); }
    catch (error) {
      if (!(error instanceof ApiError) || error.code !== "CATALOG_CONFIRMATION_REQUIRED") throw error;
      if (!window.confirm(`${error.message}\n\nHệ thống giữ nguyên số lượng tồn và snapshot đơn hàng. Tiếp tục?`)) throw error;
      return catalogApi.updateProduct(id, { ...payload, acknowledge_warnings: true });
    }
  }

  async function updateWarehouseWithWarning(id: string, payload: Partial<Warehouse>) {
    try { return await catalogApi.updateWarehouse(id, payload); }
    catch (error) {
      if (!(error instanceof ApiError) || error.code !== "CATALOG_CONFIRMATION_REQUIRED") throw error;
      if (!window.confirm(`${error.message}\n\nCác nghiệp vụ cũ vẫn được tiếp tục xử lý. Tiếp tục?`)) throw error;
      return catalogApi.updateWarehouse(id, { ...payload, acknowledge_warnings: true });
    }
  }

  useEffect(() => {
    setPage(1);
    setProductId("");
    setMovements(null);
    setMovementLoadFailed(false);
  }, [mode]);

  const loadProducts = useCallback(
    async (all = false) => {
      const response = await catalogApi.listProducts({
        page: all ? 1 : page,
        page_size: all ? 100 : 20,
        q: all ? undefined : appliedSearch || undefined,
      });
      const items = [...response.items];
      if (all) {
        for (let next = 2; next <= response.pagination.total_pages; next += 1) {
          items.push(
            ...(await catalogApi.listProducts({ page: next, page_size: 100 }))
              .items,
          );
        }
      }
      setProducts(items);
      if (!all) setTotalPages(Math.max(1, response.pagination.total_pages));
    },
    [page, appliedSearch],
  );

  const loadWarehouses = useCallback(async () => {
    const response = await catalogApi.listWarehouses({
      page: 1,
      page_size: 100,
    });
    const items = [...response.items];
    for (let next = 2; next <= response.pagination.total_pages; next += 1) {
      items.push(
        ...(await catalogApi.listWarehouses({ page: next, page_size: 100 }))
          .items,
      );
    }
    setWarehouses(items);
    setWarehouseId(
      (current) =>
        current || items.find((w) => w.active)?.id || items[0]?.id || "",
    );
  }, []);

  const loadInventory = useCallback(async () => {
    if (!warehouseId) {
      setInventory([]);
      return;
    }
    const response = await catalogApi.listInventory(warehouseId, {
      page,
      page_size: 20,
    });
    setInventory(response.items);
    setTotalPages(Math.max(1, response.pagination.total_pages));
  }, [warehouseId, page]);

  useEffect(() => {
    setLoading(true);
    setError("");
    const task =
      mode === "products"
        ? loadProducts()
        : Promise.all([loadProducts(true), loadWarehouses()]);
    void task
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : "Không thể tải dữ liệu."),
      )
      .finally(() => setLoading(false));
  }, [mode, loadProducts, loadWarehouses]);

  useEffect(() => {
    if (mode !== "inventory" || !warehouseId) return;
    setLoading(true);
    setError("");
    void loadInventory()
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : "Không thể tải tồn kho."),
      )
      .finally(() => setLoading(false));
  }, [mode, warehouseId, loadInventory]);

  useEffect(() => {
    if (mode !== "inventory" || !warehouseId || !productCode) {
      setLoadedPair(null);
      setPairLoading(false);
      return;
    }
    let current = true;
    setPairLoading(true);
    setError("");
    void catalogApi
      .listInventory(warehouseId, {
        page: 1,
        page_size: 20,
        product_code: productCode,
      })
      .then((response) => {
        if (!current) return;
        const item =
          response.items.find(
            (candidate) => candidate.product_id === productId,
          ) ?? null;
        setLoadedPair({ key: pairKey, item });
        setQuantity(item ? String(item.quantity) : "");
      })
      .catch((err: unknown) => {
        if (current)
          setError(errorText(err, "Không thể tra cứu tồn kho của sản phẩm."));
      })
      .finally(() => {
        if (current) setPairLoading(false);
      });
    return () => {
      current = false;
    };
  }, [mode, warehouseId, productId, productCode, pairKey]);

  const visibleWarehouses = useMemo(() => {
    const term = warehouseSearch.trim().toLocaleLowerCase("vi");
    if (!term) return warehouses;
    return warehouses.filter((item) =>
      `${item.warehouse_code} ${item.name} ${item.address}`
        .toLocaleLowerCase("vi")
        .includes(term),
    );
  }, [warehouseSearch, warehouses]);

  async function saveProduct(event: FormEvent) {
    event.preventDefault();
    if (!productForm) return;
    setBusy(true);
    setError("");
    try {
      const payload = {
        ...productForm,
        current_unit_price_vnd: productForm.current_unit_price_vnd,
        unit_weight_kg: productForm.unit_weight_kg || null,
      };
      if (editProductId) await updateProductWithWarning(editProductId, payload);
      else await catalogApi.createProduct(payload);
      setProductForm(null);
      setEditProductId(null);
      setNotice("Đã lưu sản phẩm.");
      await loadProducts(mode === "inventory");
    } catch (err) {
      setError(errorText(err, "Không thể lưu sản phẩm."));
    } finally {
      setBusy(false);
    }
  }

  async function deactivateProduct(product: Product) {
    setBusy(true);
    setError("");
    try {
      await updateProductWithWarning(product.id, { active: false });
      setNotice("Đã ngừng kinh doanh sản phẩm.");
      await loadProducts(mode === "inventory");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Không thể cập nhật sản phẩm.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function saveWarehouse(event: FormEvent) {
    event.preventDefault();
    if (!warehouseForm) return;
    setBusy(true);
    setError("");
    try {
      if (editWarehouseId)
        await updateWarehouseWithWarning(editWarehouseId, warehouseForm);
      else await catalogApi.createWarehouse(warehouseForm);
      setWarehouseForm(null);
      setEditWarehouseId(null);
      setNotice("Đã lưu thông tin kho.");
      await loadWarehouses();
    } catch (err) {
      setError(errorText(err, "Không thể lưu thông tin kho."));
    } finally {
      setBusy(false);
    }
  }

  async function deactivateWarehouse(warehouse: Warehouse) {
    setBusy(true);
    setError("");
    try {
      await updateWarehouseWithWarning(warehouse.id, { active: false });
      setNotice("Đã tạm ngừng hoạt động kho.");
      await loadWarehouses();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể cập nhật kho.");
    } finally {
      setBusy(false);
    }
  }

  async function saveInventory(event: FormEvent) {
    event.preventDefault();
    if (!pairReady || pairLoading || busy || !warehouseId || !productId) return;
    setBusy(true);
    setError("");
    setMovements(null);
    const payload: {
      quantity: number;
      expected_version?: number;
      reason: string;
    } = { quantity: Number(quantity), reason: reason.trim() };
    payload.expected_version = pairInventory?.version ?? 0;
    try {
      await catalogApi.updateInventory(warehouseId, productId, payload);
      setNotice("Đã cập nhật tồn kho.");
      setReason("");
      await Promise.all([loadInventory(), reloadPair()]);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setLoadedPair(null);
        try {
          await Promise.all([loadInventory(), reloadPair()]);
          setError(
            "Dữ liệu tồn kho vừa được cập nhật bởi phiên khác. Vui lòng kiểm tra số dư mới và thử lại.",
          );
        } catch (refreshError) {
          setError(
            errorText(
              refreshError,
              "Không thể tải lại số dư mới. Vui lòng chọn lại mặt hàng.",
            ),
          );
        }
      } else {
        setError(errorText(err, "Không thể cập nhật tồn kho."));
      }
    } finally {
      setBusy(false);
    }
  }

  async function reloadPair() {
    if (!warehouseId || !productId || !selectedProduct) return;
    const response = await catalogApi.listInventory(warehouseId, {
      page: 1,
      page_size: 20,
      product_code: selectedProduct.product_code,
    });
    const item =
      response.items.find((candidate) => candidate.product_id === productId) ??
      null;
    setLoadedPair({ key: pairKey, item });
    setQuantity(item ? String(item.quantity) : "");
  }

  async function showMovements(
    nextPage = 1,
    filters = appliedMovementFilters,
  ) {
    if (!warehouseId || !productId) return;
    setBusy(true);
    setError("");
    try {
      const response = await catalogApi.listMovements(
        warehouseId,
        productId,
        {
          page: nextPage,
          movement_type: filters.movementType || undefined,
          from: filters.from
            ? movementDateBoundary(filters.from, false)
            : undefined,
          to: filters.to ? movementDateBoundary(filters.to, true) : undefined,
        },
      );
      setMovements(response.items);
      setMovementPage(response.pagination.page);
      setMovementTotalPages(Math.max(1, response.pagination.total_pages));
      setMovementLoadFailed(false);
    } catch (err) {
      setMovements([]);
      setMovementPage(1);
      setMovementTotalPages(1);
      setMovementLoadFailed(true);
      setError(
        err instanceof Error
          ? err.message
          : "Không thể tải lịch sử biến động tồn kho.",
      );
    } finally {
      setBusy(false);
    }
  }

  function applyMovementFilters(event: FormEvent) {
    event.preventDefault();
    if (
      movementFilters.from &&
      movementFilters.to &&
      movementFilters.from > movementFilters.to
    ) {
      setError("Ngày bắt đầu không được sau ngày kết thúc.");
      return;
    }
    const filters = { ...movementFilters };
    setAppliedMovementFilters(filters);
    void showMovements(1, filters);
  }

  function clearMovementFilters() {
    setMovementFilters(emptyMovementFilters);
    setAppliedMovementFilters(emptyMovementFilters);
    void showMovements(1, emptyMovementFilters);
  }

  return (
    <div className="management-page">
      <div className="content-head">
        <div>
          <span className="eyebrow">
            <span className="dot" />{" "}
            {mode === "products" ? "DANH MỤC HÀNG HÓA" : "HỆ THỐNG KHO & TỒN"}
          </span>
          <h1>
            {mode === "products"
              ? "Quản lý sản phẩm"
              : "Quản lý kho và tồn kho"}
          </h1>
          <p>
            {mode === "products"
              ? coordinator
                ? "Khai báo mã hàng, đơn vị tính, khối lượng quy chuẩn và đơn giá niêm yết."
                : "Tra cứu quy cách hàng hóa và trạng thái kinh doanh hiện hành."
              : coordinator
                ? "Theo dõi tồn kho thực tế, lượng hàng đang giữ cho đơn và điều chỉnh kiểm kê theo từng điểm kho."
                : "Tra cứu số dư tồn thực tế và hàng đang giữ tại từng điểm kho."}
          </p>
        </div>
        {mode === "products" && coordinator && (
          <div className="content-head__actions">
            <button
              className="primary-button compact"
              type="button"
              onClick={() => {
                setEditProductId(null);
                setProductForm({ ...emptyProduct });
              }}
            >
              + Thêm sản phẩm
            </button>
          </div>
        )}
        {mode === "inventory" && coordinator && (
          <div className="content-head__actions">
            <button
              className="primary-button compact"
              type="button"
              onClick={() => {
                setEditWarehouseId(null);
                setWarehouseForm({ ...emptyWarehouse });
              }}
            >
              + Thêm kho
            </button>
          </div>
        )}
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

      {mode === "products" ? (
        <>
          {productForm && (
            <section className="ops-card">
              <div className="ops-card__header">
                <div>
                  <h2>
                    {editProductId
                      ? "Cập nhật thông tin sản phẩm"
                      : "Khai báo sản phẩm mới"}
                  </h2>
                  <p className="ops-card__desc">
                    Khai báo mã hàng, đơn vị tính, đơn giá niêm yết và khối lượng
                    đơn vị (tùy chọn).
                  </p>
                </div>
              </div>
              <form onSubmit={(e) => void saveProduct(e)}>
                <div className="ops-grid">
                  <label>
                    Mã sản phẩm
                    <input
                      aria-label="Mã sản phẩm"
                      required
                      placeholder="Ví dụ: SP-001"
                      value={productForm.product_code}
                      onChange={(e) =>
                        setProductForm({
                          ...productForm,
                          product_code: e.target.value,
                        })
                      }
                    />
                  </label>
                  <label className="ops-field--span-2">
                    Tên sản phẩm
                    <input
                      aria-label="Tên sản phẩm"
                      required
                      placeholder="Nhập tên thương mại hoặc quy cách hàng"
                      value={productForm.name}
                      onChange={(e) =>
                        setProductForm({ ...productForm, name: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    Đơn vị tính
                    <select
                      aria-label="Đơn vị"
                      value={productForm.unit}
                      onChange={(e) =>
                        setProductForm({ ...productForm, unit: e.target.value })
                      }
                    >
                      <option value="cai">cái</option>
                      <option value="hop">hộp</option>
                      <option value="thung">thùng</option>
                      <option value="chai">chai</option>
                      <option value="tui">túi</option>
                      <option value="goi">gói</option>
                    </select>
                  </label>
                  <label>
                    Đơn giá (VND)
                    <input
                      aria-label="Đơn giá VND"
                      type="number"
                      min="0"
                      required
                      value={productForm.current_unit_price_vnd}
                      onChange={(e) =>
                        setProductForm({
                          ...productForm,
                          current_unit_price_vnd: e.target.value,
                        })
                      }
                    />
                  </label>
                  <label>
                    Khối lượng đơn vị (kg)
                    <input
                      aria-label="Khối lượng kg"
                      type="number"
                      min="0"
                      step="0.001"
                      placeholder="Tùy chọn, ví dụ: 0.500"
                      value={productForm.unit_weight_kg}
                      onChange={(e) =>
                        setProductForm({
                          ...productForm,
                          unit_weight_kg: e.target.value,
                        })
                      }
                    />
                  </label>
                </div>
                <div className="ops-card__footer">
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() => setProductForm(null)}
                  >
                    Đóng
                  </button>
                  <div className="ops-card__footer-end">
                    <button className="primary-button compact" disabled={busy}>
                      Lưu sản phẩm
                    </button>
                  </div>
                </div>
              </form>
            </section>
          )}

          <section className="ops-card">
            <div className="ops-card__header">
              <div>
                <h2>Danh mục mặt hàng</h2>
                <p className="ops-card__desc">
                  Tìm nhanh theo mã hoặc tên mặt hàng trong danh mục chuẩn.
                </p>
              </div>
            </div>

            <form
              className="ops-grid ops-grid--2"
              style={{ marginBottom: "16px" }}
              onSubmit={(e) => {
                e.preventDefault();
                setPage(1);
                setAppliedSearch(search.trim());
              }}
            >
              <label>
                Tìm sản phẩm
                <input
                  aria-label="Tìm sản phẩm"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Nhập mã hoặc tên sản phẩm…"
                />
              </label>
              <div>
                <button className="secondary-button" type="submit">
                  Tìm
                </button>
              </div>
            </form>

            {loading ? (
              <p className="field-hint">Đang tải danh mục sản phẩm…</p>
            ) : products.length === 0 ? (
              <EmptyState
                title="Không có sản phẩm phù hợp"
                description="Chưa có mặt hàng nào khớp với từ khóa tra cứu hiện tại."
              />
            ) : (
              <div className="table-scroll">
                <table className="management-table">
                  <thead>
                    <tr>
                      <th scope="col">Mã hàng</th>
                      <th scope="col">Tên mặt hàng</th>
                      <th scope="col">Đơn vị</th>
                      {coordinator && (
                        <th scope="col" className="num-col">
                          Đơn giá niêm yết
                        </th>
                      )}
                      <th scope="col">Trạng thái</th>
                      {coordinator && (
                        <th scope="col" className="num-col">
                          Thao tác
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <strong>{p.product_code}</strong>
                        </td>
                        <td>{p.name}</td>
                        <td>{UNIT_LABELS[p.unit as ProductUnit] ?? p.unit}</td>
                        {coordinator && (
                          <td className="num-col">
                            {p.current_unit_price_vnd === undefined
                              ? "—"
                              : formatVnd(p.current_unit_price_vnd)}
                          </td>
                        )}
                        <td>
                          <StatusBadge
                            tone={p.active ? "success" : "danger"}
                            label={
                              p.active ? "Đang hoạt động" : "Ngừng kinh doanh"
                            }
                          />
                        </td>
                        {coordinator && (
                          <td className="num-col">
                            <button
                              className="text-button"
                              type="button"
                              onClick={() => {
                                setEditProductId(p.id);
                                setProductForm({
                                  product_code: p.product_code,
                                  name: p.name,
                                  unit: p.unit,
                                  current_unit_price_vnd:
                                    p.current_unit_price_vnd ?? "",
                                  unit_weight_kg: p.unit_weight_kg ?? "",
                                });
                              }}
                            >
                              Sửa
                            </button>
                            {p.active && (
                              <button
                                aria-label={`Vô hiệu hóa ${p.product_code}`}
                                className="text-button danger"
                                type="button"
                                onClick={() => void deactivateProduct(p)}
                              >
                                Vô hiệu hóa
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="pagination">
              <button disabled={page <= 1} onClick={() => setPage(page - 1)}>
                ← Trước
              </button>
              <span>
                Trang {page}/{totalPages}
              </span>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
              >
                Sau →
              </button>
            </div>
          </section>
        </>
      ) : (
        <>
          {warehouseForm && (
            <section className="ops-card">
              <div className="ops-card__header">
                <div>
                  <h2>
                    {editWarehouseId
                      ? "Cập nhật thông tin điểm kho"
                      : "Khai báo điểm kho mới"}
                  </h2>
                  <p className="ops-card__desc">
                    Mỗi điểm kho có mã định danh riêng để phân bổ đơn hàng và
                    quản lý nhân sự kho.
                  </p>
                </div>
              </div>
              <form onSubmit={(e) => void saveWarehouse(e)}>
                <div className="ops-grid">
                  <label>
                    Mã kho
                    <input
                      aria-label="Mã kho"
                      required
                      placeholder="Ví dụ: KHO-HN-01"
                      value={warehouseForm.warehouse_code}
                      onChange={(e) =>
                        setWarehouseForm({
                          ...warehouseForm,
                          warehouse_code: e.target.value,
                        })
                      }
                    />
                  </label>
                  <label>
                    Tên kho
                    <input
                      aria-label="Tên kho"
                      required
                      placeholder="Tên kho phân phối"
                      value={warehouseForm.name}
                      onChange={(e) =>
                        setWarehouseForm({
                          ...warehouseForm,
                          name: e.target.value,
                        })
                      }
                    />
                  </label>
                  <label>
                    Địa chỉ kho
                    <input
                      aria-label="Địa chỉ kho"
                      required
                      placeholder="Địa chỉ vật lý của kho"
                      value={warehouseForm.address}
                      onChange={(e) =>
                        setWarehouseForm({
                          ...warehouseForm,
                          address: e.target.value,
                        })
                      }
                    />
                  </label>
                </div>
                <div className="ops-card__footer">
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() => setWarehouseForm(null)}
                  >
                    Đóng
                  </button>
                  <div className="ops-card__footer-end">
                    <button className="primary-button compact" disabled={busy}>
                      Lưu kho
                    </button>
                  </div>
                </div>
              </form>
            </section>
          )}

          <section className="ops-card">
            <div className="ops-card__header">
              <div>
                <h2>Danh sách kho vận hành</h2>
                <p className="ops-card__desc">
                  Chọn một điểm kho bên dưới để xem số dư tồn thực tế và lịch sử
                  nhập xuất.
                </p>
              </div>
            </div>

            <div className="ops-grid ops-grid--2">
              <label>
                Tìm kho
                <input
                  aria-label="Tìm kho"
                  value={warehouseSearch}
                  onChange={(e) => setWarehouseSearch(e.target.value)}
                  placeholder="Mã kho, tên kho hoặc khu vực…"
                />
              </label>
            </div>

            <div className="warehouse-chips">
              {visibleWarehouses.map((warehouse) => (
                <div key={warehouse.id} className="warehouse-chip-item">
                  <button
                    type="button"
                    disabled={busy}
                    className={
                      warehouseId === warehouse.id
                        ? "warehouse-chip active"
                        : "warehouse-chip"
                    }
                    onClick={() => {
                      setWarehouseId(warehouse.id);
                      setPage(1);
                      setProductId("");
                      setMovements(null);
                      setLoadedPair(null);
                    }}
                  >
                    {warehouse.warehouse_code} · {warehouse.name}
                    {!warehouse.active ? " (Ngừng hoạt động)" : ""}
                  </button>
                  {coordinator && (
                    <>
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => {
                          setEditWarehouseId(warehouse.id);
                          setWarehouseForm({
                            warehouse_code: warehouse.warehouse_code,
                            name: warehouse.name,
                            address: warehouse.address,
                          });
                        }}
                      >
                        Sửa
                      </button>
                      {warehouse.active && (
                        <button
                          type="button"
                          className="text-button danger"
                          onClick={() => void deactivateWarehouse(warehouse)}
                        >
                          Vô hiệu hóa
                        </button>
                      )}
                    </>
                  )}
                </div>
              ))}
            </div>
            {visibleWarehouses.length === 0 && (
              <EmptyState
                compact
                title="Không tìm thấy kho phù hợp"
                description="Hãy kiểm tra lại từ khóa hoặc thêm điểm kho mới."
              />
            )}
          </section>

          <section className="ops-card">
            <div className="ops-card__header">
              <div>
                <h2>Tồn kho tại điểm kho đang chọn</h2>
                <p className="ops-card__desc">
                  Đối chiếu tồn thực tế tại kho với lượng hàng đang được giữ cho
                  các đơn đã duyệt phân bổ.
                </p>
              </div>
            </div>

            {loading ? (
              <p className="field-hint">Đang tải số liệu tồn kho…</p>
            ) : inventory.length === 0 ? (
              <EmptyState
                title="Chưa có mặt hàng nào được ghi nhận tồn"
                description="Chọn mặt hàng bên dưới để khởi tạo số dư kiểm kê ban đầu cho kho này."
              />
            ) : (
              <div className="table-scroll">
                <table className="management-table">
                  <thead>
                    <tr>
                      <th scope="col">Sản phẩm</th>
                      <th scope="col" className="num-col">
                        Tồn thực tế
                      </th>
                      <th scope="col" className="num-col">
                        Đang giữ cho đơn
                      </th>
                      <th scope="col" className="num-col">
                        Khả dụng
                      </th>
                      <th scope="col">Trạng thái tồn</th>
                      <th scope="col" className="num-col">
                        Phiên bản
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {inventory.map((item) => {
                      const available = item.quantity - item.reserved_quantity;
                      return (
                        <tr key={item.id}>
                          <td>
                            <strong>{item.product_code}</strong> ·{" "}
                            {item.product_name}
                          </td>
                          <td className="num-col">
                            {item.quantity === 0
                              ? "0 (đã ghi nhận)"
                              : item.quantity}
                          </td>
                          <td className="num-col">{item.reserved_quantity}</td>
                          <td className="num-col">
                            <strong>{available}</strong>
                          </td>
                          <td>
                            <StatusBadge
                              tone={
                                available > 0
                                  ? "success"
                                  : item.quantity > 0
                                    ? "info"
                                    : "warning"
                              }
                              label={
                                available > 0
                                  ? "Sẵn sàng phân bổ"
                                  : item.quantity > 0
                                    ? "Đã giữ hết"
                                    : "Hết tồn khả dụng"
                              }
                            />
                          </td>
                          <td className="num-col">#{item.version}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="pagination">
              <button disabled={page <= 1} onClick={() => setPage(page - 1)}>
                ← Trước
              </button>
              <span>
                Trang {page}/{totalPages}
              </span>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
              >
                Sau →
              </button>
            </div>

            <div className="inventory-form">
              <div className="ops-grid ops-grid--2">
                <label>
                  Tra cứu / chọn mặt hàng kiểm kê
                  <select
                    aria-label={
                      coordinator ? "Sản phẩm cần cập nhật" : "Sản phẩm"
                    }
                    value={productId}
                    disabled={busy || !warehouseId}
                    onChange={(e) => {
                      setLoadedPair(null);
                      setProductId(e.target.value);
                      setMovements(null);
                      setMovementFilters(appliedMovementFilters);
                      setMovementLoadFailed(false);
                      setMovementPage(1);
                    }}
                  >
                    <option value="">Chọn sản phẩm</option>
                    {products
                      .filter(
                        (product) =>
                          product.active ||
                          !coordinator ||
                          inventory.some(
                            (item) => item.product_id === product.id,
                          ),
                      )
                      .map((product) => (
                        <option key={product.id} value={product.id}>
                          {product.product_code} · {product.name}
                        </option>
                      ))}
                  </select>
                </label>

                {coordinator && productId && (
                  <div>
                    <button
                      className="secondary-button"
                      type="button"
                      disabled={busy}
                      onClick={() => void showMovements(1)}
                    >
                      Xem lịch sử biến động
                    </button>
                  </div>
                )}

                {productId && (
                  <p className="field-hint" role="status">
                    {pairLoading
                      ? "Đang tra cứu số dư mặt hàng tại kho…"
                      : !pairReady
                        ? "Chưa tải được dữ liệu tồn kho của mặt hàng."
                        : pairInventory
                          ? `Tồn đã ghi nhận: ${pairInventory.quantity} · Phiên bản #${pairInventory.version}.`
                          : `${selectedProduct?.product_code ?? "Sản phẩm"}: chưa ghi nhận tồn kho tại kho này.`}
                  </p>
                )}
              </div>
            </div>

            {coordinator && (
              <form
                className="inventory-form"
                onSubmit={(e) => void saveInventory(e)}
              >
                <div className="ops-grid">
                  <label>
                    Số lượng tồn thực tế mới
                    <input
                      aria-label="Số lượng tồn mới"
                      type="number"
                      min="0"
                      required
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                    />
                  </label>
                  <label className="ops-field--span-2">
                    Lý do kiểm kê / điều chỉnh
                    <input
                      aria-label="Lý do kiểm kê"
                      required
                      placeholder="Ví dụ: Kiểm kê định kỳ cuối ca trực"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    />
                  </label>
                </div>
                {error && <div className="form-error">{error}</div>}
                {notice && <div className="notice">{notice}</div>}
                <div className="ops-card__footer">
                  <span className="ops-card__desc">
                    Hệ thống tự động kiểm tra phiên bản dữ liệu để tránh ghi đè
                    đồng thời.
                  </span>
                  <div className="ops-card__footer-end">
                    <button
                      className="primary-button compact"
                      disabled={busy || pairLoading || !pairReady || !productId}
                    >
                      Cập nhật tồn kho
                    </button>
                  </div>
                </div>
              </form>
            )}

            {movements && (
              <div className="movement-list">
                <h3>Lịch sử biến động tồn kho</h3>
                <form
                  className="ops-grid ops-grid--2"
                  aria-label="Lọc lịch sử biến động"
                  onSubmit={applyMovementFilters}
                >
                  <label>
                    Loại biến động
                    <select
                      aria-label="Loại biến động"
                      value={movementFilters.movementType}
                      onChange={(event) =>
                        setMovementFilters((current) => ({
                          ...current,
                          movementType: event.target.value,
                        }))
                      }
                    >
                      <option value="">Tất cả loại</option>
                      {Object.entries(MOVEMENT_TYPE_LABELS).map(
                        ([type, label]) => (
                          <option key={type} value={type}>
                            {label}
                          </option>
                        ),
                      )}
                    </select>
                  </label>
                  <label>
                    Từ ngày
                    <input
                      aria-label="Từ ngày"
                      type="date"
                      value={movementFilters.from}
                      onChange={(event) =>
                        setMovementFilters((current) => ({
                          ...current,
                          from: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <label>
                    Đến ngày
                    <input
                      aria-label="Đến ngày"
                      type="date"
                      value={movementFilters.to}
                      onChange={(event) =>
                        setMovementFilters((current) => ({
                          ...current,
                          to: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <div className="ops-card__footer-end">
                    <button
                      className="primary-button compact"
                      type="submit"
                      disabled={busy}
                    >
                      Lọc lịch sử
                    </button>
                    <button
                      className="secondary-button"
                      type="button"
                      disabled={busy}
                      onClick={clearMovementFilters}
                    >
                      Xóa bộ lọc
                    </button>
                  </div>
                </form>
                {!movementLoadFailed &&
                  (movements.length === 0 ? (
                    <EmptyState
                      compact
                      title="Không có biến động phù hợp"
                      description="Thử đổi khoảng ngày hoặc loại biến động."
                    />
                  ) : (
                    movements.map((movement) => (
                      <article key={movement.id}>
                        <div className="badge-group">
                          <StatusBadge
                            tone={
                              movement.delta_on_hand > 0
                                ? "success"
                                : movement.delta_on_hand < 0
                                  ? "warning"
                                  : "info"
                            }
                            label={
                              MOVEMENT_TYPE_LABELS[movement.movement_type] ??
                              "Biến động tồn"
                            }
                          />
                          <span className="code-tag">
                            {movement.movement_type}
                          </span>
                        </div>
                        <div>
                          Tồn thực tế:{" "}
                          {movement.before_on_hand ?? "Chưa khai báo"} →{" "}
                          <strong>{movement.after_on_hand}</strong> (
                          {movement.delta_on_hand >= 0 ? "+" : ""}
                          {movement.delta_on_hand})
                        </div>
                        <div>
                          Tồn giữ:{" "}
                          {movement.before_reserved ?? "Chưa khai báo"} →{" "}
                          <strong>{movement.after_reserved}</strong> (
                          {movement.delta_reserved >= 0 ? "+" : ""}
                          {movement.delta_reserved})
                        </div>
                        <small>
                          {formatVnDateTime(movement.created_at)}{" "}
                          · Người thực hiện: {movement.actor_id}
                          {movement.reason
                            ? ` · Ghi chú: ${movement.reason}`
                            : ""}
                          {movement.reference_type
                            ? ` · Nghiệp vụ nguồn: ${movement.reference_type}`
                            : ""}
                          {movement.reference_id
                            ? ` · Mã: ${movement.reference_id}`
                            : ""}
                        </small>
                      </article>
                    ))
                  ))}
                {!movementLoadFailed && (
                  <div className="pagination">
                    <button
                      disabled={busy || movementPage <= 1}
                      onClick={() =>
                        void showMovements(
                          movementPage - 1,
                          appliedMovementFilters,
                        )
                      }
                    >
                      ← Mới hơn
                    </button>
                    <span>
                      Trang {movementPage}/{movementTotalPages}
                    </span>
                    <button
                      disabled={busy || movementPage >= movementTotalPages}
                      onClick={() =>
                        void showMovements(
                          movementPage + 1,
                          appliedMovementFilters,
                        )
                      }
                    >
                      Cũ hơn →
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
