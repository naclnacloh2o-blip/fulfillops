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
  const [movementPage, setMovementPage] = useState(1);
  const [movementTotalPages, setMovementTotalPages] = useState(1);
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

  useEffect(() => {
    setPage(1);
    setProductId("");
    setMovements(null);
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
      if (editProductId) await catalogApi.updateProduct(editProductId, payload);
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
      await catalogApi.updateProduct(product.id, { active: false });
      setNotice("Đã vô hiệu hóa sản phẩm.");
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
        await catalogApi.updateWarehouse(editWarehouseId, warehouseForm);
      else await catalogApi.createWarehouse(warehouseForm);
      setWarehouseForm(null);
      setEditWarehouseId(null);
      setNotice("Đã lưu kho.");
      await loadWarehouses();
    } catch (err) {
      setError(errorText(err, "Không thể lưu kho."));
    } finally {
      setBusy(false);
    }
  }
  async function deactivateWarehouse(warehouse: Warehouse) {
    setBusy(true);
    setError("");
    try {
      await catalogApi.updateWarehouse(warehouse.id, { active: false });
      setNotice("Đã vô hiệu hóa kho.");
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
      reason?: string;
    } = { quantity: Number(quantity) };
    payload.expected_version = pairInventory?.version ?? 0;
    if (reason.trim()) payload.reason = reason.trim();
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
            "Dữ liệu tồn kho vừa thay đổi. Vui lòng kiểm tra số lượng mới và thử lại.",
          );
        } catch (refreshError) {
          setError(
            errorText(
              refreshError,
              "Không thể tải lại dữ liệu. Vui lòng chọn lại sản phẩm.",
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
  async function showMovements(nextPage = movementPage) {
    if (!warehouseId || !productId) return;
    setBusy(true);
    setError("");
    try {
      const response = await catalogApi.listMovements(
        warehouseId,
        productId,
        nextPage,
      );
      setMovements(response.items);
      setMovementPage(response.pagination.page);
      setMovementTotalPages(Math.max(1, response.pagination.total_pages));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tải lịch sử.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="management-page">
      <div className="content-head">
        <div>
          <span className="eyebrow pink">
            <span className="dot" />{" "}
            {mode === "products" ? "DANH MỤC SẢN PHẨM" : "KHO & TỒN KHO"}
          </span>
          <h1>
            {mode === "products"
              ? "Quản lý sản phẩm"
              : "Quản lý kho và tồn kho"}
          </h1>
          <p>
            {coordinator
              ? "Bạn có quyền cập nhật dữ liệu Sprint 1."
              : "Bạn đang ở chế độ tra cứu chỉ đọc."}
          </p>
        </div>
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
          <section className="feature-card management-card">
            <form
              className="management-toolbar"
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
                  placeholder="Mã hoặc tên sản phẩm"
                />
              </label>
              <button className="logout-button" type="submit">
                Tìm
              </button>
              {coordinator && (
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
              )}
            </form>
            {productForm && (
              <form
                className="management-form"
                onSubmit={(e) => void saveProduct(e)}
              >
                <label>
                  Mã sản phẩm
                  <input
                    aria-label="Mã sản phẩm"
                    required
                    value={productForm.product_code}
                    onChange={(e) =>
                      setProductForm({
                        ...productForm,
                        product_code: e.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  Tên sản phẩm
                  <input
                    aria-label="Tên sản phẩm"
                    required
                    value={productForm.name}
                    onChange={(e) =>
                      setProductForm({ ...productForm, name: e.target.value })
                    }
                  />
                </label>
                <label>
                  Đơn vị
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
                  Đơn giá VND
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
                  Khối lượng kg
                  <input
                    aria-label="Khối lượng kg"
                    type="number"
                    min="0"
                    step="0.001"
                    value={productForm.unit_weight_kg}
                    onChange={(e) =>
                      setProductForm({
                        ...productForm,
                        unit_weight_kg: e.target.value,
                      })
                    }
                  />
                </label>
                <button className="primary-button compact" disabled={busy}>
                  Lưu sản phẩm
                </button>
                <button
                  className="logout-button"
                  type="button"
                  onClick={() => setProductForm(null)}
                >
                  Đóng
                </button>
              </form>
            )}
            {loading ? (
              <p>Đang tải sản phẩm…</p>
            ) : products.length === 0 ? (
              <p>Không có sản phẩm phù hợp.</p>
            ) : (
              <div className="table-scroll">
                <table className="management-table">
                  <thead>
                    <tr>
                      <th>Mã</th>
                      <th>Tên</th>
                      <th>Đơn vị</th>
                      <th>Đơn giá</th>
                      <th>Trạng thái</th>
                      {coordinator && <th>Thao tác</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <strong>{p.product_code}</strong>
                        </td>
                        <td>{p.name}</td>
                        <td>{p.unit}</td>
                        <td>{p.current_unit_price_vnd} ₫</td>
                        <td>
                          {p.active ? "Đang hoạt động" : "Đã vô hiệu hóa"}
                        </td>
                        {coordinator && (
                          <td>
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
                                    p.current_unit_price_vnd,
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
          <section className="feature-card management-card">
            <h2>Danh sách kho</h2>
            <div className="management-toolbar">
              <label>
                Tìm kho
                <input
                  aria-label="Tìm kho"
                  value={warehouseSearch}
                  onChange={(e) => setWarehouseSearch(e.target.value)}
                  placeholder="Mã, tên hoặc địa chỉ kho"
                />
              </label>
              {coordinator && (
                <button
                  className="logout-button"
                  type="button"
                  onClick={() => {
                    setEditWarehouseId(null);
                    setWarehouseForm({ ...emptyWarehouse });
                  }}
                >
                  + Thêm kho
                </button>
              )}
            </div>
            {warehouseForm && (
              <form
                className="management-form"
                onSubmit={(e) => void saveWarehouse(e)}
              >
                <label>
                  Mã kho
                  <input
                    aria-label="Mã kho"
                    required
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
                  Địa chỉ
                  <input
                    aria-label="Địa chỉ kho"
                    required
                    value={warehouseForm.address}
                    onChange={(e) =>
                      setWarehouseForm({
                        ...warehouseForm,
                        address: e.target.value,
                      })
                    }
                  />
                </label>
                <button className="primary-button compact" disabled={busy}>
                  Lưu kho
                </button>
                <button
                  className="logout-button"
                  type="button"
                  onClick={() => setWarehouseForm(null)}
                >
                  Đóng
                </button>
              </form>
            )}
            <div className="warehouse-chips">
              {visibleWarehouses.map((warehouse) => (
                <div key={warehouse.id}>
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
                    {!warehouse.active ? " (ngừng hoạt động)" : ""}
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
            {visibleWarehouses.length === 0 && <p>Không có kho phù hợp.</p>}
          </section>

          <section className="feature-card management-card">
            <h2>Tồn kho tại kho đã chọn</h2>
            {loading ? (
              <p>Đang tải tồn kho…</p>
            ) : inventory.length === 0 ? (
              <p>Chưa có số dư tồn kho được ghi nhận.</p>
            ) : (
              <div className="table-scroll">
                <table className="management-table">
                  <thead>
                    <tr>
                      <th>Sản phẩm</th>
                      <th>Tồn Sprint 1</th>
                      <th>Reserved (Sprint 2)</th>
                      <th>Version</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inventory.map((item) => (
                      <tr key={item.id}>
                        <td>
                          {item.product_code} · {item.product_name}
                        </td>
                        <td>
                          {item.quantity === 0
                            ? "0 (đã ghi nhận)"
                            : item.quantity}
                        </td>
                        <td>{item.reserved_quantity}</td>
                        <td>{item.version}</td>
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

            <div className="management-form inventory-form">
              <label>
                Sản phẩm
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
              {productId && (
                <p className="field-hint" role="status">
                  {pairLoading
                    ? "Đang tra cứu cặp kho–sản phẩm…"
                    : !pairReady
                      ? "Chưa tải được tồn kho của sản phẩm."
                      : pairInventory
                        ? `Tồn đã ghi nhận: ${pairInventory.quantity}; version ${pairInventory.version}.`
                        : `${selectedProduct?.product_code ?? "Sản phẩm"}: chưa ghi nhận tồn kho (UNKNOWN).`}
                </p>
              )}
            </div>

            {coordinator && (
              <form
                className="management-form inventory-form"
                onSubmit={(e) => void saveInventory(e)}
              >
                <label>
                  Số lượng tồn mới
                  <input
                    aria-label="Số lượng tồn mới"
                    type="number"
                    min="0"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                  />
                </label>
                <label>
                  Lý do (không bắt buộc)
                  <input
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </label>
                <button
                  className="primary-button compact"
                  disabled={busy || pairLoading || !pairReady || !productId}
                >
                  Cập nhật tồn kho
                </button>
              </form>
            )}
            {coordinator && productId && (
              <button
                className="logout-button"
                type="button"
                disabled={busy}
                onClick={() => void showMovements(1)}
              >
                Xem lịch sử biến động
              </button>
            )}

            {movements && (
              <div className="movement-list">
                <h3>Lịch sử biến động</h3>
                {movements.length === 0 ? (
                  <p>Chưa có biến động.</p>
                ) : (
                  movements.map((movement) => (
                    <article key={movement.id}>
                      <strong>{movement.movement_type}</strong> · tồn{" "}
                      {movement.before_on_hand ?? "UNKNOWN"} →{" "}
                      {movement.after_on_hand} (
                      {movement.delta_on_hand >= 0 ? "+" : ""}
                      {movement.delta_on_hand})
                      <small>
                        {new Date(movement.created_at).toLocaleString("vi-VN")}{" "}
                        · {movement.actor_id}
                        {movement.reason ? ` · ${movement.reason}` : ""}
                        {movement.reference_type
                          ? ` · ${movement.reference_type}`
                          : ""}
                      </small>
                    </article>
                  ))
                )}
                <div className="pagination">
                  <button
                    disabled={busy || movementPage <= 1}
                    onClick={() => void showMovements(movementPage - 1)}
                  >
                    ← Mới hơn
                  </button>
                  <span>
                    Trang {movementPage}/{movementTotalPages}
                  </span>
                  <button
                    disabled={busy || movementPage >= movementTotalPages}
                    onClick={() => void showMovements(movementPage + 1)}
                  >
                    Cũ hơn →
                  </button>
                </div>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
