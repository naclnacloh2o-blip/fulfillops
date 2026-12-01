import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { Role } from "../auth/auth-api";
import { catalogApi, type Warehouse } from "../catalog/catalog-api";
import {
  ordersApi,
  type CoordinatorOrderDetail,
  type OrderAvailability,
  type OrderListItem,
} from "../orders/orders-api";
import { ApiError } from "../../shared/api/client";
import {
  fulfillmentApi,
  type AllocationPlanLine,
  type FulfillmentAllocation,
  type FulfillmentStaff,
  type TaskAction,
} from "./fulfillment-api";

interface DraftLine {
  key: number;
  orderItemId: string;
  warehouseId: string;
  quantity: string;
}

const taskLabels: Record<string, string> = {
  PENDING: "Chờ phân công",
  ASSIGNED: "Đã phân công",
  IN_PROGRESS: "Đang soạn",
  READY: "Sẵn sàng xuất",
  BLOCKED: "Có sai lệch",
  ISSUED: "Đã xuất",
  CANCELLED: "Đã hủy",
};

function errorText(error: unknown, fallback: string) {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : fallback;
}

function AllocationSummary({
  allocation,
}: {
  allocation: FulfillmentAllocation;
}) {
  return (
    <article className="fulfillment-allocation">
      <header>
        <div>
          <strong>
            {allocation.warehouse_code} · {allocation.warehouse_name}
          </strong>
          <small>{allocation.order_code}</small>
        </div>
        <span className="role-pill">
          {taskLabels[allocation.task.status] ?? allocation.task.status}
        </span>
      </header>
      <ul>
        {allocation.items.map((item) => (
          <li key={item.id}>
            {item.product_code} · {item.product_name}:{" "}
            <strong>
              {item.quantity} {item.unit}
            </strong>
          </li>
        ))}
      </ul>
      <p className="field-hint">
        Người phụ trách: {allocation.task.assignee_name ?? "Chưa phân công"}
        {allocation.task.reason ? ` · Ghi chú: ${allocation.task.reason}` : ""}
      </p>
    </article>
  );
}

export function FulfillmentPage({
  role,
  userId,
  carrierMode = false,
}: {
  role: Role;
  userId: string;
  carrierMode?: boolean;
}) {
  const coordinator = role === "COORDINATOR";
  const [orders, setOrders] = useState<OrderListItem[]>([]);
  const [orderSearch, setOrderSearch] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState("");
  const [order, setOrder] = useState<CoordinatorOrderDetail | null>(null);
  const [availability, setAvailability] = useState<OrderAvailability | null>(
    null,
  );
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [staff, setStaff] = useState<FulfillmentStaff[]>([]);
  const [allocations, setAllocations] = useState<FulfillmentAllocation[]>([]);
  const [draftLines, setDraftLines] = useState<DraftLine[]>([]);
  const [staffWarehouse, setStaffWarehouse] = useState<Record<string, string>>(
    {},
  );
  const [taskAssignee, setTaskAssignee] = useState<Record<string, string>>({});
  const [taskReason, setTaskReason] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [nextKey, setNextKey] = useState(1);

  const loadAllocations = useCallback(async (orderId?: string) => {
    const response = await fulfillmentApi.list(orderId);
    setAllocations(response.items);
    setTaskAssignee(
      Object.fromEntries(
        response.items.map((item) => [
          item.task.id,
          item.task.assignee_id ?? "",
        ]),
      ),
    );
  }, []);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError("");
    const task = coordinator
      ? Promise.all([
          ordersApi.listOrders({
            page: 1,
            page_size: 100,
            status: "CONFIRMED",
          }),
          catalogApi.listWarehouses({ page: 1, page_size: 100 }),
          fulfillmentApi.listStaff(),
        ]).then(([orderResponse, warehouseResponse, staffResponse]) => {
          if (!current) return;
          setOrders(orderResponse.items);
          setWarehouses(warehouseResponse.items.filter((item) => item.active));
          setStaff(staffResponse.items);
          setStaffWarehouse(
            Object.fromEntries(
              staffResponse.items.map((item) => [
                item.id,
                item.warehouse_id ?? "",
              ]),
            ),
          );
          setSelectedOrderId(
            (value) => value || orderResponse.items[0]?.id || "",
          );
        })
      : loadAllocations();
    void task
      .catch(
        (err: unknown) =>
          current &&
          setError(errorText(err, "Không thể tải dữ liệu thực hiện đơn.")),
      )
      .finally(() => current && setLoading(false));
    return () => {
      current = false;
    };
  }, [coordinator, loadAllocations]);

  useEffect(() => {
    if (!coordinator || !selectedOrderId) return;
    let current = true;
    setLoading(true);
    setError("");
    setOrder(null);
    setAvailability(null);
    setAllocations([]);
    setDraftLines([]);
    void Promise.all([
      ordersApi.getOrder(selectedOrderId),
      ordersApi.getAvailability(selectedOrderId),
      fulfillmentApi.list(selectedOrderId),
    ])
      .then(([orderResponse, availabilityResponse, allocationResponse]) => {
        if (!current) return;
        if (!("recipient_name" in orderResponse))
          throw new Error("Không nhận được chi tiết đơn cho điều phối viên.");
        const detail = orderResponse as CoordinatorOrderDetail;
        setOrder(detail);
        setAvailability(availabilityResponse);
        setAllocations(allocationResponse.items);
        setTaskAssignee(
          Object.fromEntries(
            allocationResponse.items.map((item) => [
              item.task.id,
              item.task.assignee_id ?? "",
            ]),
          ),
        );
        const replacementReady = detail.items.some(
          (item) => (item.delivery_progress?.replacement_quantity ?? 0) > 0,
        );
        if (allocationResponse.items.length === 0 || replacementReady) {
          const targets = replacementReady
            ? detail.items.filter(
                (item) =>
                  (item.delivery_progress?.replacement_quantity ?? 0) > 0,
              )
            : detail.items;
          const initial = targets.map((item, index) => {
            const targetQuantity = replacementReady
              ? item.delivery_progress?.replacement_quantity ?? 0
              : item.quantity;
            const suitable = availabilityResponse.warehouses.find((warehouse) =>
              warehouse.items.some(
                (stock) =>
                  stock.product_code === item.product_code_snapshot &&
                  (stock.available_quantity ?? -1) >= targetQuantity,
              ),
            );
            return {
              key: index + 1,
              orderItemId: item.id,
              warehouseId:
                suitable?.warehouse_id ??
                availabilityResponse.warehouses[0]?.warehouse_id ??
                "",
              quantity: String(targetQuantity),
            };
          });
          setDraftLines(initial);
          setNextKey(initial.length + 1);
        } else setDraftLines([]);
      })
      .catch(
        (err: unknown) =>
          current &&
          setError(errorText(err, "Không thể tải đơn và tồn khả dụng.")),
      )
      .finally(() => current && setLoading(false));
    return () => {
      current = false;
    };
  }, [coordinator, selectedOrderId]);

  const planError = useMemo(() => {
    if (!order) return "";
    const replacementReady = order.items.some(
      (item) => (item.delivery_progress?.replacement_quantity ?? 0) > 0,
    );
    if (allocations.length > 0 && !replacementReady) return "";
    const pairs = new Set<string>();
    const totals = new Map<string, number>();
    for (const line of draftLines) {
      const quantity = Number(line.quantity);
      if (
        !line.orderItemId ||
        !line.warehouseId ||
        !Number.isInteger(quantity) ||
        quantity <= 0
      )
        return "Mỗi dòng phải có mặt hàng, kho và số lượng nguyên dương.";
      const pair = `${line.orderItemId}:${line.warehouseId}`;
      if (pairs.has(pair))
        return "Không được lặp cùng mặt hàng và kho trong phương án.";
      pairs.add(pair);
      totals.set(
        line.orderItemId,
        (totals.get(line.orderItemId) ?? 0) + quantity,
      );
    }
    for (const item of order.items) {
      const targetQuantity = replacementReady
        ? item.delivery_progress?.replacement_quantity ?? 0
        : item.quantity;
      if ((totals.get(item.id) ?? 0) !== targetQuantity)
        return `Tổng phân bổ ${item.product_code_snapshot} phải bằng ${targetQuantity}.`;
    }
    return "";
  }, [allocations.length, draftLines, order]);

  async function approvePlan() {
    if (!order || planError || draftLines.length === 0) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const lines: AllocationPlanLine[] = draftLines.map((line) => ({
        order_item_id: line.orderItemId,
        warehouse_id: line.warehouseId,
        quantity: Number(line.quantity),
      }));
      const response = await fulfillmentApi.approve(order.id, lines);
      setAllocations(response.items);
      setDraftLines([]);
      if (allocations.length > 0) {
        const refreshed = await ordersApi.getOrder(order.id);
        if ("recipient_name" in refreshed)
          setOrder(refreshed as CoordinatorOrderDetail);
      }
      setNotice("Đã duyệt phương án và giữ tồn kho nguyên tử.");
    } catch (err) {
      setError(errorText(err, "Không thể duyệt phương án."));
    } finally {
      setBusy(false);
    }
  }

  async function searchConfirmedOrders() {
    setBusy(true);
    setError("");
    try {
      const response = await ordersApi.listOrders({
        page: 1,
        page_size: 100,
        status: "CONFIRMED",
        q: orderSearch,
      });
      setOrders(response.items);
      setSelectedOrderId((current) =>
        response.items.some((item) => item.id === current)
          ? current
          : (response.items[0]?.id ?? ""),
      );
    } catch (err) {
      setError(errorText(err, "Không thể tìm đơn đã xác nhận."));
    } finally {
      setBusy(false);
    }
  }

  async function saveStaffWarehouse(staffId: string) {
    const warehouseId = staffWarehouse[staffId];
    if (!warehouseId) return;
    setBusy(true);
    setError("");
    try {
      const updated = await fulfillmentApi.assignStaffWarehouse(
        staffId,
        warehouseId,
      );
      setStaff((items) =>
        items.map((item) => (item.id === updated.id ? updated : item)),
      );
      setNotice("Đã cập nhật kho làm việc của nhân viên.");
    } catch (err) {
      setError(errorText(err, "Không thể gán kho cho nhân viên."));
    } finally {
      setBusy(false);
    }
  }

  async function act(allocation: FulfillmentAllocation, action: TaskAction) {
    const payload: {
      action: TaskAction;
      assignee_id?: string;
      reason?: string;
    } = { action };
    if (action === "assign")
      payload.assignee_id = taskAssignee[allocation.task.id];
    if (action === "report" || action === "resume")
      payload.reason = taskReason[allocation.task.id]?.trim();
    if (
      (action === "assign" && !payload.assignee_id) ||
      ((action === "report" || action === "resume") && !payload.reason)
    ) {
      setError(
        action === "assign"
          ? "Hãy chọn nhân viên phụ trách."
          : "Hãy nhập lý do cụ thể.",
      );
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const updated = await fulfillmentApi.updateTask(
        allocation.task.id,
        payload,
      );
      setAllocations((items) =>
        items.map((item) => (item.id === updated.id ? updated : item)),
      );
      setTaskReason((values) => ({ ...values, [allocation.task.id]: "" }));
      setNotice("Đã cập nhật trạng thái nhiệm vụ.");
    } catch (err) {
      setError(errorText(err, "Không thể cập nhật nhiệm vụ."));
    } finally {
      setBusy(false);
    }
  }

  async function handoff(allocation: FulfillmentAllocation) {
    const task = allocation.task;
    const assignee = taskAssignee[task.id];
    const reason = taskReason[task.id]?.trim();
    if (!task.version || !assignee || assignee === task.assignee_id || !reason) {
      setError("Hãy chọn nhân viên khác trong kho và nhập lý do bàn giao.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await fulfillmentApi.reassignTask(task.id, {
        expected_version: task.version, assignee_id: assignee, reason,
      });
      setAllocations((await fulfillmentApi.list(selectedOrderId || undefined)).items);
      setTaskReason((values) => ({ ...values, [task.id]: "" }));
      setNotice("Đã bàn giao nhiệm vụ và giữ nguyên lượng giữ hàng.");
    } catch (err) {
      setError(errorText(err, "Không thể bàn giao nhiệm vụ."));
    } finally {
      setBusy(false);
    }
  }

  function updateDraft(
    key: number,
    field: "orderItemId" | "warehouseId" | "quantity",
    value: string,
  ) {
    setDraftLines((lines) =>
      lines.map((line) =>
        line.key === key ? { ...line, [field]: value } : line,
      ),
    );
  }

  if (loading && (!coordinator || !selectedOrderId))
    return (
      <section className="management-card" role="status">
        Đang tải khu xử lý kho…
      </section>
    );

  return (
    <section className="management-page" aria-labelledby="fulfillment-title">
      <div className="content-head">
        <div>
          <span className="eyebrow pink">SPRINT 02 · KHO</span>
          <h1 id="fulfillment-title">Phân bổ & thực hiện đơn</h1>
          <p>
            {coordinator
              ? "Duyệt giữ hàng, phân công và theo dõi xử lý tại kho."
              : "Xử lý các nhiệm vụ được giao tại kho của bạn."}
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

      {coordinator && (
        <>
          <section className="management-card">
            <h2>1. Chọn đơn đã xác nhận</h2>
            <div className="management-toolbar">
              <label>
                Tìm theo mã đơn
                <input
                  aria-label="Tìm đơn đã xác nhận"
                  value={orderSearch}
                  onChange={(event) => setOrderSearch(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      void searchConfirmedOrders();
                    }
                  }}
                />
              </label>
              <button
                className="primary-button compact"
                type="button"
                disabled={busy}
                onClick={() => void searchConfirmedOrders()}
              >
                Tìm đơn
              </button>
              <label>
                Đơn hàng
                <select
                  aria-label="Đơn hàng đã xác nhận"
                  value={selectedOrderId}
                  onChange={(event) => setSelectedOrderId(event.target.value)}
                >
                  <option value="">Chọn đơn</option>
                  {orders.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.order_code}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {orders.length === 0 && (
              <p>Không có đơn CONFIRMED đang chờ xử lý.</p>
            )}
          </section>

          {order && (allocations.length === 0 || order.items.some((item) => (item.delivery_progress?.replacement_quantity ?? 0) > 0)) && (
            <section className="management-card">
              <h2>2. {allocations.length > 0 ? "Phân bổ lại sau thu hồi" : "Lập phương án phân bổ"}</h2>
              {allocations.length > 0 && <p className="field-hint">Chỉ phân bổ phần đã đối soát xong và được đánh dấu có thể phân bổ lại.</p>}
              {availability && (
                <div className="table-scroll">
                  <table className="management-table">
                    <thead>
                      <tr>
                        <th>Kho</th>
                        {order.items.map((item) => (
                          <th key={item.id}>{item.product_code_snapshot}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {availability.warehouses.map((warehouse) => (
                        <tr key={warehouse.warehouse_id}>
                          <td>
                            {warehouse.warehouse_code} ·{" "}
                            {warehouse.warehouse_name}
                          </td>
                          {order.items.map((item) => {
                            const stock = warehouse.items.find(
                              (candidate) =>
                                candidate.product_code ===
                                item.product_code_snapshot,
                            );
                            return (
                              <td key={item.id}>
                                {stock?.available_quantity ?? "Chưa khai báo"} /
                                cần {allocations.length > 0 ? (item.delivery_progress?.replacement_quantity ?? 0) : item.quantity}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="table-scroll">
                <table className="management-table">
                  <thead>
                    <tr>
                      <th>Mặt hàng</th>
                      <th>Kho</th>
                      <th>Số lượng</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {draftLines.map((line) => (
                      <tr key={line.key}>
                        <td>
                          <select
                            aria-label={`Mặt hàng dòng ${line.key}`}
                            value={line.orderItemId}
                            onChange={(event) =>
                              updateDraft(
                                line.key,
                                "orderItemId",
                                event.target.value,
                              )
                            }
                          >
                            {order.items.filter((item) => allocations.length === 0 || (item.delivery_progress?.replacement_quantity ?? 0) > 0).map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.product_code_snapshot} ·{" "}
                                {item.product_name_snapshot}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <select
                            aria-label={`Kho dòng ${line.key}`}
                            value={line.warehouseId}
                            onChange={(event) =>
                              updateDraft(
                                line.key,
                                "warehouseId",
                                event.target.value,
                              )
                            }
                          >
                            {warehouses.map((warehouse) => (
                              <option key={warehouse.id} value={warehouse.id}>
                                {warehouse.warehouse_code} · {warehouse.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <input
                            aria-label={`Số lượng dòng ${line.key}`}
                            type="number"
                            min="1"
                            step="1"
                            value={line.quantity}
                            onChange={(event) =>
                              updateDraft(
                                line.key,
                                "quantity",
                                event.target.value,
                              )
                            }
                          />
                        </td>
                        <td>
                          <button
                            className="text-button danger"
                            type="button"
                            onClick={() =>
                              setDraftLines((lines) =>
                                lines.filter((item) => item.key !== line.key),
                              )
                            }
                          >
                            Xóa dòng
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="fulfillment-actions">
                <button
                  className="text-button"
                  type="button"
                  onClick={() => {
                    const item = order.items.find(
                      (candidate) =>
                        allocations.length === 0 ||
                        (candidate.delivery_progress?.replacement_quantity ?? 0) > 0,
                    );
                    setDraftLines((lines) => [
                      ...lines,
                      {
                        key: nextKey,
                        orderItemId: item?.id ?? "",
                        warehouseId: warehouses[0]?.id ?? "",
                        quantity: "1",
                      },
                    ]);
                    setNextKey((key) => key + 1);
                  }}
                >
                  + Thêm dòng chia kho
                </button>
                <button
                  className="primary-button compact"
                  type="button"
                  disabled={
                    busy || Boolean(planError) || draftLines.length === 0
                  }
                  onClick={() => void approvePlan()}
                >
                  Duyệt & giữ hàng
                </button>
              </div>
              {planError && (
                <p className="field-hint" role="status">
                  {planError}
                </p>
              )}
            </section>
          )}

          <section className="management-card">
            <h2>Nhân viên kho</h2>
            <div className="table-scroll">
              <table className="management-table">
                <thead>
                  <tr>
                    <th>Nhân viên</th>
                    <th>Email</th>
                    <th>Kho làm việc</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {staff.map((person) => (
                    <tr key={person.id}>
                      <td>{person.full_name}</td>
                      <td>{person.email}</td>
                      <td>
                        <select
                          aria-label={`Kho làm việc của ${person.full_name}`}
                          value={staffWarehouse[person.id] ?? ""}
                          onChange={(event) =>
                            setStaffWarehouse((values) => ({
                              ...values,
                              [person.id]: event.target.value,
                            }))
                          }
                        >
                          <option value="">Chưa gán</option>
                          {warehouses.map((warehouse) => (
                            <option key={warehouse.id} value={warehouse.id}>
                              {warehouse.warehouse_code} · {warehouse.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <button
                          className="text-button"
                          type="button"
                          disabled={busy || !staffWarehouse[person.id]}
                          onClick={() => void saveStaffWarehouse(person.id)}
                        >
                          Lưu kho
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <section className="management-card">
        <h2>{coordinator ? "3. Lô phân bổ & nhiệm vụ" : "Nhiệm vụ của tôi"}</h2>
        {allocations.length === 0 ? (
          <p>Chưa có nhiệm vụ phù hợp.</p>
        ) : (
          allocations.map((allocation) => (
            <div key={allocation.id} className="fulfillment-task">
              <AllocationSummary allocation={allocation} />
              {coordinator ? (
                <div className="management-form">
                  {(allocation.task.status === "PENDING" ||
                    (!carrierMode && allocation.task.status === "ASSIGNED")) && (
                    <>
                      <label>
                        Người phụ trách
                        <select
                          aria-label={`Người phụ trách ${allocation.warehouse_code}`}
                          value={taskAssignee[allocation.task.id] ?? ""}
                          onChange={(event) =>
                            setTaskAssignee((values) => ({
                              ...values,
                              [allocation.task.id]: event.target.value,
                            }))
                          }
                        >
                          <option value="">Chọn nhân viên</option>
                          {staff
                            .filter(
                              (person) =>
                                person.warehouse_id === allocation.warehouse_id,
                            )
                            .map((person) => (
                              <option key={person.id} value={person.id}>
                                {person.full_name}
                              </option>
                            ))}
                        </select>
                      </label>
                      <button
                        className="primary-button compact"
                        disabled={busy}
                        type="button"
                        onClick={() => void act(allocation, "assign")}
                      >
                        Phân công
                      </button>
                    </>
                  )}
                  {carrierMode && ["ASSIGNED", "IN_PROGRESS", "READY", "BLOCKED"].includes(allocation.task.status) && <>
                    <label>Nhân viên tiếp quản<select
                      aria-label={`Nhân viên tiếp quản ${allocation.warehouse_code}`}
                      value={taskAssignee[allocation.task.id] ?? ""}
                      onChange={(event) => setTaskAssignee({ ...taskAssignee, [allocation.task.id]: event.target.value })}
                    >
                      <option value="">Chọn nhân viên cùng kho</option>
                      {staff.filter((person) => person.warehouse_id === allocation.warehouse_id && person.id !== allocation.task.assignee_id)
                        .map((person) => <option key={person.id} value={person.id}>{person.full_name}</option>)}
                    </select></label>
                    <label>Lý do bàn giao<input maxLength={500} value={taskReason[allocation.task.id] ?? ""}
                      onChange={(event) => setTaskReason({ ...taskReason, [allocation.task.id]: event.target.value })}
                    /></label>
                    <button className="primary-button compact" type="button" disabled={busy} onClick={() => void handoff(allocation)}>Bàn giao nhiệm vụ</button>
                  </>}
                  {allocation.task.status === "BLOCKED" && (
                    <>
                      <label>
                        Lý do xử lý
                        <input
                          aria-label={`Lý do mở lại ${allocation.warehouse_code}`}
                          value={taskReason[allocation.task.id] ?? ""}
                          onChange={(event) =>
                            setTaskReason((values) => ({
                              ...values,
                              [allocation.task.id]: event.target.value,
                            }))
                          }
                        />
                      </label>
                      <button
                        className="primary-button compact"
                        disabled={busy}
                        type="button"
                        onClick={() => void act(allocation, "resume")}
                      >
                        Mở lại nhiệm vụ
                      </button>
                    </>
                  )}
                </div>
              ) : allocation.task.assignee_id === userId ? (
                <div className="management-form">
                  {allocation.task.status === "ASSIGNED" && (
                    <button
                      className="primary-button compact"
                      disabled={busy}
                      type="button"
                      onClick={() => void act(allocation, "start")}
                    >
                      Bắt đầu soạn
                    </button>
                  )}
                  {allocation.task.status === "IN_PROGRESS" && (
                    <button
                      className="primary-button compact"
                      disabled={busy}
                      type="button"
                      onClick={() => void act(allocation, "ready")}
                    >
                      Đánh dấu sẵn sàng
                    </button>
                  )}
                  {(allocation.task.status === "IN_PROGRESS" ||
                    allocation.task.status === "READY") && (
                    <>
                      <label>
                        Lý do sai lệch
                        <input
                          aria-label={`Lý do sai lệch ${allocation.warehouse_code}`}
                          value={taskReason[allocation.task.id] ?? ""}
                          onChange={(event) =>
                            setTaskReason((values) => ({
                              ...values,
                              [allocation.task.id]: event.target.value,
                            }))
                          }
                        />
                      </label>
                      <button
                        className="text-button danger"
                        disabled={busy}
                        type="button"
                        onClick={() => void act(allocation, "report")}
                      >
                        Báo sai lệch
                      </button>
                    </>
                  )}
                  {allocation.task.status === "READY" && (
                    <button
                      className="primary-button compact"
                      disabled={busy}
                      type="button"
                      onClick={() => void act(allocation, "issue")}
                    >
                      Xuất hàng
                    </button>
                  )}
                </div>
              ) : (
                <p className="field-hint">
                  Nhiệm vụ này đang được giao cho nhân viên khác trong kho.
                </p>
              )}
            </div>
          ))
        )}
      </section>
    </section>
  );
}
