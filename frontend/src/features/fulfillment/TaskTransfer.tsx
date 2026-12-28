import React, { useEffect, useState } from "react";
import {
  fulfillmentApi,
  staffLabel,
  type FulfillmentAllocation,
  type FulfillmentStaff,
} from "./fulfillment-api";

type Draft = { recipient: string; reason: string };
const emptyDraft: Draft = { recipient: "", reason: "" };

export function TaskTransfer({
  allocation,
  staff,
  userId,
  busy,
  setBusy,
  onTransferred,
}: {
  allocation: FulfillmentAllocation;
  staff: FulfillmentStaff[];
  userId: string;
  busy: boolean;
  setBusy: (value: boolean) => void;
  onTransferred: (updated: FulfillmentAllocation) => void;
}) {
  const { task, warehouse_code, order_code } = allocation;
  const candidates = staff.filter(
    (person) =>
      person.warehouse_id === allocation.warehouse_id &&
      person.id !== task.assignee_id,
  );
  const draftKey = `transfer:${userId}:${task.id}`;
  const revision = `${task.version}:${task.assignee_id}`;
  const [draft, setDraft] = useState<Draft>(() => {
    try {
      const saved = JSON.parse(
        window.sessionStorage.getItem(draftKey) ?? "null",
      );
      if (
        saved?.revision === revision &&
        typeof saved.recipient === "string" &&
        typeof saved.reason === "string"
      )
        return { recipient: saved.recipient, reason: saved.reason };
    } catch {
      /* Storage may be disabled. */
    }
    return emptyDraft;
  });
  const [error, setError] = useState("");
  const recipient = candidates.find((person) => person.id === draft.recipient);
  useEffect(() => {
    if (draft.recipient && !recipient) {
      setDraft({ ...draft, recipient: "" });
      setError("Người đã chọn không còn đủ điều kiện nhận nhiệm vụ.");
      return;
    }
    try {
      if (!draft.recipient && !draft.reason)
        window.sessionStorage.removeItem(draftKey);
      else
        window.sessionStorage.setItem(
          draftKey,
          JSON.stringify({ ...draft, revision }),
        );
    } catch {
      /* The form still works without storage. */
    }
  }, [draft, draftKey, revision, recipient]);

  async function transfer() {
    if (!recipient) return setError("Hãy chọn người nhận chuyển giao.");
    const reason = draft.reason.trim();
    if (!reason) return setError("Hãy nhập lý do cụ thể.");
    setBusy(true);
    setError("");
    try {
      const updated = await fulfillmentApi.updateTask(task.id, {
        action: "transfer",
        assignee_id: recipient.id,
        reason,
      });
      onTransferred(updated);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Không thể chuyển giao nhiệm vụ.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (!candidates.length)
    return (
      <p role="status" className="field-hint">
        Đơn {order_code} chưa có nhân viên khác đang hoạt động tại kho{" "}
        {warehouse_code} để nhận nhiệm vụ.
      </p>
    );
  return (
    <>
      <label>
        Người nhận chuyển giao
        <select
          aria-label={`Người nhận chuyển giao ${warehouse_code}`}
          value={recipient?.id ?? ""}
          disabled={busy}
          onChange={(event) => {
            setError("");
            setDraft({ ...draft, recipient: event.target.value });
          }}
        >
          <option value="">Chọn người nhận mới</option>
          {candidates.map((person) => (
            <option key={person.id} value={person.id}>
              {staffLabel(person)}
            </option>
          ))}
        </select>
      </label>
      <label>
        Lý do chuyển giao
        <input
          aria-label={`Lý do chuyển giao ${warehouse_code}`}
          value={draft.reason}
          disabled={busy}
          onChange={(event) => {
            setError("");
            setDraft({ ...draft, reason: event.target.value });
          }}
        />
      </label>
      <button
        className="primary-button compact"
        disabled={busy}
        type="button"
        onClick={() => void transfer()}
      >
        Chuyển giao nhiệm vụ
      </button>
      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
    </>
  );
}
