import React, { useCallback, useEffect, useState, type FormEvent } from "react";
import { EmptyState, StatusBadge } from "../../shared/ui/ops-ui";
import { adminApi, type AdminCarrier } from "./admin-api";

export function PartnerAdminPage() {
  const [items, setItems] = useState<AdminCarrier[]>([]);
  const [q, setQ] = useState("");
  const [active, setActive] = useState("");
  const [form, setForm] = useState({ code: "", name: "" });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (signal?: AbortSignal) => {
    const response = await adminApi.listCarriers({ q: q || undefined, active: active || undefined }, signal);
    setItems(response.items);
  }, [q, active]);

  useEffect(() => {
    const controller = new AbortController();
    setError("");
    void load(controller.signal).catch((err: unknown) => {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Không thể tải danh sách đối tác.");
    });
    return () => controller.abort();
  }, [load]);

  async function create(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      await adminApi.createCarrier(form);
      setForm({ code: "", name: "" });
      setNotice("Đã thêm đối tác vận chuyển.");
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Không thể thêm đối tác."); }
    finally { setBusy(false); }
  }

  async function toggle(item: AdminCarrier) {
    setBusy(true); setError(""); setNotice("");
    try {
      await adminApi.updateCarrier(item.id, { active: !item.active, expected_version: item.version });
      setNotice(item.active ? "Đã ngừng hoạt động đối tác." : "Đã kích hoạt lại đối tác.");
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Không thể cập nhật đối tác."); }
    finally { setBusy(false); }
  }

  return <div className="management-page">
    <div className="content-head"><div><span className="eyebrow"><span className="dot" /> ĐỐI TÁC VẬN CHUYỂN</span><h1>Quản lý đối tác</h1><p>Duy trì danh mục đơn vị vận chuyển dùng cho vận đơn và bàn giao.</p></div></div>
    {error && <div className="form-error" role="alert">{error}</div>}
    {notice && <div className="notice" role="status">{notice}</div>}
    <section className="ops-card"><div className="ops-card__header"><div><h2>Thêm đối tác</h2><p className="ops-card__desc">Mã đối tác được giữ cố định sau khi tạo.</p></div></div>
      <form className="ops-grid ops-grid--2" onSubmit={(event) => void create(event)}>
        <label>Mã đối tác<input aria-label="Mã đối tác" required value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} /></label>
        <label>Tên đối tác<input aria-label="Tên đối tác" required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
        <div><button className="primary-button compact" disabled={busy}>Thêm đối tác</button></div>
      </form>
    </section>
    <section className="ops-card"><div className="ops-card__header"><div><h2>Danh sách đối tác</h2></div></div>
      <div className="ops-grid ops-grid--2"><label>Tìm kiếm<input aria-label="Tìm đối tác" value={q} onChange={(event) => setQ(event.target.value)} /></label><label>Trạng thái<select aria-label="Lọc trạng thái đối tác" value={active} onChange={(event) => setActive(event.target.value)}><option value="">Tất cả</option><option value="true">Đang hoạt động</option><option value="false">Ngừng hoạt động</option></select></label></div>
      {items.length === 0 ? <EmptyState title="Chưa có đối tác phù hợp" description="Thêm đối tác mới hoặc thay đổi bộ lọc." /> : <div className="table-scroll"><table className="management-table"><thead><tr><th>Mã</th><th>Tên</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>{items.map((item) => <tr key={item.id}><td>{item.code}</td><td>{item.name}</td><td><StatusBadge status={item.active ? "ACTIVE" : "INACTIVE"} label={item.active ? "Đang hoạt động" : "Ngừng hoạt động"} /></td><td><button className="secondary-button compact" type="button" disabled={busy} onClick={() => void toggle(item)}>{item.active ? "Ngừng hoạt động" : "Kích hoạt"}</button></td></tr>)}</tbody></table></div>}
    </section>
  </div>;
}
