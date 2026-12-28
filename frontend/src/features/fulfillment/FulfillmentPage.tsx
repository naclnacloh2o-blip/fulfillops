import React, { useCallback, useEffect, useState } from "react";
import { TaskTransfer } from "./TaskTransfer";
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
  staffLabel,
  taskAssigneeLabel,
  type FulfillmentAllocation,
  type FulfillmentStaff,
  type TaskAction,
} from "./fulfillment-api";

const taskLabels: Record<string, string> = {
  PENDING: "Chờ phân công",
  ASSIGNED: "Đã phân công",
  IN_PROGRESS: "Đang soạn",
  READY: "Sẵn sàng bàn giao",
  BLOCKED: "Có sai lệch",
  ISSUED: "Đã bàn giao hoặc xuất kho",
  CANCELLED: "Đã hủy",
};

function errorText(error: unknown, fallback: string) {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : fallback;
}

function AllocationSummary({
  allocation,
  assignee,
}: {
  allocation: FulfillmentAllocation;
  assignee?: FulfillmentStaff;
}) {
  return (
    <article className="fulfillment-allocation">
      <header>
        <div>
          <strong>
            {allocation.warehouse_code} · {allocation.warehouse_name}
          </strong>
          <small>Đơn {allocation.order_code}</small>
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
        Người phụ trách: {taskAssigneeLabel(allocation.task, assignee)}
        {allocation.task.reason ? ` · Ghi chú: ${allocation.task.reason}` : ""}
      </p>
    </article>
  );
}

export function FulfillmentPage({
  role,
  userId,
}: {
  role: Role;
  userId: string;
}) {
  const coordinator = role === "COORDINATOR";
  const [orders, setOrders] = useState<OrderListItem[]>([]);
  // Bind a selection to this history entry, including searches beyond page one.
  const [initial] = useState(() => {
    const saved = window.history.state?.fulfillment;
    return coordinator && saved?.userId === userId ? saved as { orderId: string; query: string } : null;
  });
  const [orderSearch, setOrderSearch] = useState(initial?.query ?? "");
  const [query, setQuery] = useState(initial?.query ?? "");
  const [transferred, setTransferred] = useState<{ taskId: string; version: number; message: string } | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState("");
  const [order, setOrder] = useState<CoordinatorOrderDetail | null>(null);
  const [availability, setAvailability] = useState<OrderAvailability | null>(
    null,
  );
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [staff, setStaff] = useState<FulfillmentStaff[]>([]);
  const [allocations, setAllocations] = useState<FulfillmentAllocation[]>([]);
  const [legacyWarehouse, setLegacyWarehouse] = useState("");
  const [replacement, setReplacement] = useState({ allocationId: "", warehouseId: "", reason: "" });
  const [staffWarehouse, setStaffWarehouse] = useState<Record<string, string>>(
    {},
  );
  const [taskAssignee, setTaskAssignee] = useState<Record<string, string>>({});
  const [taskReason, setTaskReason] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function selectOrder(orderId: string, appliedQuery = query) {
    setQuery(appliedQuery);
    if (!orderId) {
      setOrder(null);
      setAvailability(null);
      setAllocations([]);
      setLoading(false);
    }
    setSelectedOrderId(orderId);
    setTransferred(null);
    setNotice("");
  }

  useEffect(() => {
    if (!coordinator || loading) return;
    window.history.replaceState({
      ...window.history.state,
      fulfillment: { userId, orderId: selectedOrderId, query },
    }, "");
  }, [coordinator, loading, userId, selectedOrderId, query]);

  const loadAllocations = useCallback(async (orderId?: string) => {
    const response = await fulfillmentApi.list(orderId);
    setAllocations(response.items);
    setTaskAssignee({});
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
            q: initial?.query,
          }),
          catalogApi.listWarehouses({ page: 1, page_size: 100 }),
          fulfillmentApi.listStaff(),
        ]).then(([orderResponse, warehouseResponse, staffResponse]) => {
          if (!current) return;
          setOrders(orderResponse.items);
          setWarehouses(warehouseResponse.items.filter((item) => item.active));
          setStaff(staffResponse.items);
          if (initial && !orderResponse.items.some((item) => item.id === initial.orderId)) {
            if (initial.orderId) setNotice("Đơn đã chọn không còn trong danh sách. Vui lòng chọn lại đơn.");
            setSelectedOrderId("");
          } else {
            setSelectedOrderId(initial?.orderId ?? orderResponse.items[0]?.id ?? "");
          }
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
  }, [coordinator, initial, loadAllocations]);

  useEffect(() => {
    if (!coordinator) return;
    if (!selectedOrderId) return;
    let current = true;
    setLoading(true);
    setError("");
    setOrder(null);
    setAvailability(null);
    setAllocations([]);
    setLegacyWarehouse("");
    setReplacement({ allocationId: "", warehouseId: "", reason: "" });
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
        setTaskAssignee({});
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

  useEffect(() => {
    if (loading || busy) return;
    let current = true;
    let refreshing = false;
    async function refresh() {
      if (refreshing) return;
      refreshing = true;
      try {
        const [orderList, tasks, people] = await Promise.all([
          coordinator
            ? ordersApi.listOrders({
                page: 1,
                page_size: 100,
                status: "CONFIRMED",
                q: query || undefined,
              })
            : null,
          coordinator && !selectedOrderId ? null : fulfillmentApi.list(selectedOrderId || undefined),
          coordinator ? fulfillmentApi.listStaff() : null,
        ]);
        if (!current) return;
        if (orderList) setOrders(orderList.items);
        if (tasks) setAllocations(tasks.items);
        if (people) setStaff(people.items);
      } catch (err) {
        if (current) setError(errorText(err, "Không thể cập nhật nhiệm vụ kho."));
      } finally {
        refreshing = false;
      }
    }
    window.addEventListener("focus", refresh);
    return () => {
      current = false;
      window.removeEventListener("focus", refresh);
    };
  }, [coordinator, selectedOrderId, query, busy, loading]);

  async function approvePlan() {
    if (!order || !legacyWarehouse) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fulfillmentApi.approve(order.id, order.items.map((item) => ({
        order_item_id: item.id, warehouse_id: legacyWarehouse, quantity: item.quantity,
      })));
      setAllocations(response.items);
      setNotice("Đã giữ đủ hàng cho đơn lịch sử.");
    } catch (err) {
      setError(errorText(err, "Không thể giữ hàng."));
    } finally {
      setBusy(false);
    }
  }

  async function reallocate() {
    if (!order || !replacement.allocationId || !replacement.warehouseId || !replacement.reason.trim()) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await ordersApi.reallocate(order.id, replacement.allocationId, replacement.warehouseId, replacement.reason.trim());
      await loadAllocations(order.id);
      setReplacement({ allocationId: "", warehouseId: "", reason: "" });
      setNotice("Đã giữ hàng ở phương án mới và giải phóng phương án cũ.");
    } catch (err) {
      setError(errorText(err, "Không thể phân bổ lại."));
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
      selectOrder(
        response.items.some((item) => item.id === selectedOrderId)
          ? selectedOrderId
          : (response.items[0]?.id ?? ""),
        orderSearch,
      );
    } catch (err) {
      setError(errorText(err, "Không thể tìm đơn đã xác nhận."));
    } finally {
      setBusy(false);
    }
  }

  async function saveStaffWarehouse(staffId: string) {
    const warehouseId = staffWarehouse[staffId];
    if (warehouseId === undefined) return;
    setBusy(true);
    setError("");
    try {
      const updated = await fulfillmentApi.assignStaffWarehouse(
        staffId,
        warehouseId || null,
      );
      setStaff((items) =>
        items.map((item) => (item.id === updated.id ? updated : item)),
      );
      setStaffWarehouse((values) => {
        const next = { ...values };
        delete next[staffId];
        return next;
      });
      setNotice("Đã cập nhật kho làm việc của nhân viên.");
    } catch (err) {
      setError(errorText(err, "Không thể gán kho cho nhân viên."));
    } finally {
      setBusy(false);
    }
  }

  async function act(allocation: FulfillmentAllocation, action: Exclude<TaskAction, "transfer">) {
    const payload: {
      action: TaskAction;
      assignee_id?: string;
      reason?: string;
    } = { action };
    if (action === "assign") {
      payload.assignee_id = taskAssignee[allocation.task.id];
      if (!staff.some((person) =>
        person.id === payload.assignee_id && person.warehouse_id === allocation.warehouse_id
      )) {
        setError("Hãy chọn nhân viên phụ trách.");
        return;
      }
    }
    if (action === "report" || action === "resume") {
      payload.reason = taskReason[allocation.task.id]?.trim();
      if (!payload.reason) {
        setError("Hãy nhập lý do cụ thể.");
        return;
      }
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
      setTaskAssignee((values) => ({ ...values, [allocation.task.id]: "" }));
      setNotice("Đã cập nhật trạng thái nhiệm vụ.");
    } catch (err) {
      setError(errorText(err, "Không thể cập nhật nhiệm vụ."));
    } finally {
      setBusy(false);
    }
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
          <span className="eyebrow pink">KHO HÀNG</span>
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
            <h2>Đơn đã xác nhận</h2>
            <div className="management-toolbar">
              <label>
                Tìm theo mã đơn
                <input
                  aria-label="Tìm đơn đã xác nhận"
                  disabled={busy || loading}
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
                disabled={busy || loading}
                onClick={() => void searchConfirmedOrders()}
              >
                Tìm đơn
              </button>
              <label>
                Đơn hàng
                <select
                  aria-label="Đơn hàng đã xác nhận"
                  value={selectedOrderId}
                  disabled={busy}
                  onChange={(event) => selectOrder(event.target.value)}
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

          {order && availability && allocations.length === 0 && (
            <section className="management-card">
              <h2>Giữ hàng cho đơn lịch sử</h2>
              <div className="management-toolbar">
                <label>
                  Kho giữ đủ hàng
                  <select value={legacyWarehouse} onChange={(event) => setLegacyWarehouse(event.target.value)}>
                    <option value="">Chọn kho đủ hàng</option>
                    {availability.warehouses.filter((warehouse) => warehouse.status === "ENOUGH").map((warehouse) => (
                      <option key={warehouse.warehouse_id} value={warehouse.warehouse_id}>{warehouse.warehouse_name}</option>
                    ))}
                  </select>
                </label>
                <button className="primary-button compact" type="button" disabled={busy || !legacyWarehouse} onClick={() => void approvePlan()}>
                  Giữ đủ hàng
                </button>
              </div>
            </section>
          )}

          {order && !allocations.some((item) => item.status === "ISSUED") && allocations.some((item) => item.status === "HELD") && (
            <section className="management-card">
              <h2>Phân bổ lại trước bàn giao</h2>
              <div className="management-toolbar">
                <label>Lô đang giữ hàng
                  <select value={replacement.allocationId} onChange={(event) => setReplacement({ ...replacement, allocationId: event.target.value })}>
                    <option value="">Chọn lô</option>
                    {allocations.filter((item) => item.status === "HELD").map((item) => (
                      <option key={item.id} value={item.id}>{item.warehouse_code} · {item.warehouse_name}</option>
                    ))}
                  </select>
                </label>
                <label>Kho thay thế
                  <select value={replacement.warehouseId} onChange={(event) => setReplacement({ ...replacement, warehouseId: event.target.value })}>
                    <option value="">Chọn kho</option>
                    {warehouses
                      .filter((warehouse) => {
                        const selected = allocations.find((item) => item.id === replacement.allocationId);
                        return !selected || warehouse.id !== selected.warehouse_id;
                      })
                      .map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.warehouse_code} · {warehouse.name}</option>)}
                  </select>
                </label>
                <label>Lý do phân bổ lại
                  <input maxLength={500} value={replacement.reason} onChange={(event) => setReplacement({ ...replacement, reason: event.target.value })} />
                </label>
                <button type="button" className="primary-button compact"
                  disabled={busy || !replacement.allocationId || !replacement.warehouseId || !replacement.reason.trim()}
                  onClick={() => void reallocate()}>
                  Phân bổ lại
                </button>
              </div>
            </section>
          )}

          <section className="management-card">
            <h2>Nhân viên kho</h2>
            <p className="field-hint">Lưu kho chỉ đổi nơi làm việc. Để đổi người phụ trách, chọn nhiệm vụ bên dưới.</p>
            <div className="table-scroll">
              <table className="management-table">
                <thead>
                  <tr>
                    <th>Nhân viên</th>
                    <th>Tài khoản</th>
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
                          value={staffWarehouse[person.id] ?? person.warehouse_id ?? ""}
                          disabled={busy}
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
                          disabled={busy || (staffWarehouse[person.id] ?? person.warehouse_id ?? "") === (person.warehouse_id ?? "")}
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
        <h2>{coordinator ? "Lô phân bổ và nhiệm vụ" : "Nhiệm vụ của tôi"}</h2>
        {allocations.length === 0 ? (
          <p>Chưa có nhiệm vụ phù hợp.</p>
        ) : (
          allocations.map((allocation) => (
            <div key={allocation.id} className="fulfillment-task">
              <AllocationSummary
                allocation={allocation}
                assignee={staff.find((person) => person.id === allocation.task.assignee_id)}
              />
              {transferred?.taskId === allocation.task.id && transferred.version === allocation.task.version && (
                <div className="notice" role="status">{transferred.message}</div>
              )}
              {coordinator ? (
                <div className="management-form">
                  {allocation.status === "HELD" &&
                    allocation.task.status === "PENDING" &&
                    !allocation.task.assignee_id && (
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
                          <option value="">Chọn người phụ trách</option>
                          {staff
                            .filter(
                              (person) =>
                                person.warehouse_id === allocation.warehouse_id,
                            )
                            .map((person) => (
                              <option key={person.id} value={person.id}>
                                {staffLabel(person)}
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
                  {allocation.status === "HELD" &&
                    ["ASSIGNED", "IN_PROGRESS", "READY", "BLOCKED"].includes(
                      allocation.task.status,
                    ) &&
                    allocation.task.assignee_id && (
                      <TaskTransfer
                        key={`${userId}:${allocation.task.id}:${allocation.task.version}:${allocation.task.assignee_id}`}
                        allocation={allocation}
                        staff={staff}
                        userId={userId}
                        busy={busy}
                        setBusy={setBusy}
                        onTransferred={(updated) => {
                          setError("");
                          setNotice("");
                          setAllocations((items) => items.map((item) => item.id === updated.id ? updated : item));
                          const receiver = staff.find((person) => person.id === updated.task.assignee_id);
                          setTransferred({
                            taskId: updated.task.id,
                            version: updated.task.version,
                            message: `Đã chuyển giao nhiệm vụ đơn ${updated.order_code} cho ${receiver ? staffLabel(receiver) : updated.task.assignee_name}. Trạng thái vẫn là ${taskLabels[updated.task.status]}.`,
                          });
                        }}
                      />
                    )}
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
                  {allocation.task.status === "READY" && <p role="status">Sẵn sàng bàn giao cho đối tác.</p>}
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
