import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import type { Role } from "../auth/auth-api";
import { catalogApi, type Warehouse } from "../catalog/catalog-api";
import { ApiError } from "../../shared/api/client";
import {
  EmptyState,
  StatusBadge,
  TRIP_STATUS_LABELS,
} from "../../shared/ui/ops-ui";
import { CarrierHandoverPanel } from "./CarrierHandoverPanel";
import {
  transportApi,
  type BusyInterval,
  type DeliveryOutcome,
  type Driver,
  type EligibleAllocation,
  type Trip,
  type TripAllocation,
  type Vehicle,
} from "./transport-api";

const emptyVehicle = {
  vehicle_code: "",
  plate_number: "",
  max_payload_grams: "",
  active: true,
};
const emptyTrip = {
  warehouse_id: "",
  driver_user_id: "",
  vehicle_id: "",
  scheduled_start_at: "",
  scheduled_end_at: "",
  allocation_ids: [] as string[],
};

function errorText(error: unknown, fallback: string) {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : fallback;
}

function displayTime(value: string | null | undefined) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(value));
}

function localInput(value: string) {
  if (!value) return "";
  return new Date(new Date(value).getTime() + 7 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 19);
}

function toIso(value: string) {
  const vietnamTime =
    value.length === 16 ? `${value}:00+07:00` : `${value}+07:00`;
  return new Date(vietnamTime).toISOString();
}

function grams(value: string) {
  if (!/^\d+$/.test(value)) return `${value} g`;
  return `${BigInt(value).toLocaleString("vi-VN")} g`;
}

function BusyIntervals({ intervals }: { intervals: BusyInterval[] }) {
  if (intervals.length === 0)
    return <StatusBadge tone="success" label="Sẵn sàng nhận chuyến" />;
  return (
    <ul className="transport-busy-list">
      {intervals.map((interval) => (
        <li key={interval.trip_id}>
          {displayTime(interval.scheduled_start_at)} →{" "}
          {displayTime(interval.scheduled_end_at)} (
          {TRIP_STATUS_LABELS[interval.status] ?? interval.status})
        </li>
      ))}
    </ul>
  );
}

function TripSummary({
  trip,
  selected,
  onSelect,
}: {
  trip: Trip;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      className={`transport-trip-card${selected ? " active" : ""}`}
      onClick={onSelect}
      aria-pressed={selected}
    >
      <span>
        <strong>{trip.trip_code}</strong>
        <small>
          {trip.warehouse_code} · {trip.driver_name}
        </small>
      </span>
      <span>
        <StatusBadge
          status={trip.status}
          label={TRIP_STATUS_LABELS[trip.status] ?? trip.status}
        />
        <small>{displayTime(trip.scheduled_start_at)}</small>
      </span>
    </button>
  );
}

interface DeliveryDraft {
  outcome: DeliveryOutcome;
  delivered: string;
  reason: string;
}

export function TransportPage({ role }: { role: Role }) {
  const coordinator = role === "COORDINATOR";
  const [transportTab, setTransportTab] = useState<"trips" | "carrier">("trips");
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [selectedTripId, setSelectedTripId] = useState("");
  const [selectedTrip, setSelectedTrip] = useState<Trip | null>(null);
  const [eligible, setEligible] = useState<EligibleAllocation[]>([]);
  const [vehicleForm, setVehicleForm] = useState(emptyVehicle);
  const [vehicleEditId, setVehicleEditId] = useState<string | null>(null);
  const [driverDraft, setDriverDraft] = useState<
    Record<string, { license: string; active: boolean }>
  >({});
  const [tripForm, setTripForm] = useState(emptyTrip);
  const [tripEditId, setTripEditId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [deliveryDraft, setDeliveryDraft] = useState<
    Record<string, DeliveryDraft>
  >({});
  const [attemptKeys, setAttemptKeys] = useState<
    Record<string, { key: string; signature: string }>
  >({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadResources = useCallback(async () => {
    const response = await transportApi.resources();
    setVehicles(response.vehicles);
    setDrivers(response.drivers);
    setDriverDraft(
      Object.fromEntries(
        response.drivers.map((driver) => [
          driver.id,
          { license: driver.license_number ?? "", active: driver.active },
        ]),
      ),
    );
  }, []);

  const loadTrips = useCallback(async () => {
    const response = await transportApi.listTrips();
    setTrips(response.items);
    setSelectedTripId((current) =>
      response.items.some((trip) => trip.id === current)
        ? current
        : (response.items[0]?.id ?? ""),
    );
  }, []);

  const loadWarehouses = useCallback(async () => {
    const first = await catalogApi.listWarehouses({ page: 1, page_size: 100 });
    const items = [...first.items];
    for (let page = 2; page <= first.pagination.total_pages; page += 1) {
      items.push(
        ...(await catalogApi.listWarehouses({ page, page_size: 100 })).items,
      );
    }
    setWarehouses(items);
  }, []);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError("");
    const task = coordinator
      ? Promise.all([loadResources(), loadTrips(), loadWarehouses()])
      : loadTrips();
    void task
      .catch(
        (err: unknown) =>
          current &&
          setError(errorText(err, "Không thể tải dữ liệu vận chuyển.")),
      )
      .finally(() => current && setLoading(false));
    return () => {
      current = false;
    };
  }, [coordinator, loadResources, loadTrips, loadWarehouses]);

  useEffect(() => {
    if (!selectedTripId) {
      setSelectedTrip(null);
      return;
    }
    let current = true;
    setSelectedTrip(null);
    void transportApi
      .getTrip(selectedTripId)
      .then((trip) => {
        if (current) setSelectedTrip(trip);
      })
      .catch(
        (err: unknown) =>
          current && setError(errorText(err, "Không thể tải chi tiết chuyến.")),
      );
    return () => {
      current = false;
    };
  }, [selectedTripId]);

  useEffect(() => {
    if (!coordinator || !tripForm.warehouse_id) {
      setEligible([]);
      return;
    }
    let current = true;
    void transportApi
      .eligibleAllocations(tripForm.warehouse_id, tripEditId ?? undefined)
      .then((response) => {
        if (current) setEligible(response.items);
      })
      .catch(
        (err: unknown) =>
          current &&
          setError(errorText(err, "Không thể tải lô hàng đủ điều kiện.")),
      );
    return () => {
      current = false;
    };
  }, [coordinator, tripForm.warehouse_id, tripEditId]);

  useEffect(() => {
    if (!selectedTrip) {
      setDeliveryDraft({});
      return;
    }
    const drafts: Record<string, DeliveryDraft> = {};
    for (const allocation of selectedTrip.allocations) {
      for (const item of allocation.items) {
        if (item.remaining_quantity > 0)
          drafts[item.id] = {
            outcome: "FULL",
            delivered: String(item.remaining_quantity),
            reason: "",
          };
      }
    }
    setDeliveryDraft(drafts);
  }, [selectedTrip]);

  function storeTrip(trip: Trip) {
    setSelectedTrip(trip);
    setSelectedTripId(trip.id);
    setTrips((items) =>
      items.some((item) => item.id === trip.id)
        ? items.map((item) => (item.id === trip.id ? trip : item))
        : [trip, ...items],
    );
  }

  async function saveVehicle(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (vehicleEditId) {
        const current = vehicles.find(
          (vehicle) => vehicle.id === vehicleEditId,
        );
        if (!current) return;
        const updated = await transportApi.updateVehicle(vehicleEditId, {
          expected_version: current.version,
          ...vehicleForm,
        });
        setVehicles((items) =>
          items.map((item) => (item.id === updated.id ? updated : item)),
        );
      } else {
        const created = await transportApi.createVehicle({
          vehicle_code: vehicleForm.vehicle_code,
          plate_number: vehicleForm.plate_number,
          max_payload_grams: vehicleForm.max_payload_grams,
        });
        setVehicles((items) => [...items, created]);
      }
      await loadResources();
      setVehicleForm(emptyVehicle);
      setVehicleEditId(null);
      setNotice("Đã lưu phương tiện.");
    } catch (err) {
      setError(errorText(err, "Không thể lưu phương tiện."));
    } finally {
      setBusy(false);
    }
  }

  async function saveDriver(driver: Driver) {
    const draft = driverDraft[driver.id];
    if (!draft) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const updated = await transportApi.updateDriver(driver.id, {
        expected_version: driver.version,
        license_number: draft.license.trim() || null,
        active: draft.active,
      });
      setDrivers((items) =>
        items.map((item) => (item.id === updated.id ? updated : item)),
      );
      await loadResources();
      setNotice("Đã cập nhật hồ sơ tài xế.");
    } catch (err) {
      setError(errorText(err, "Không thể cập nhật tài xế."));
    } finally {
      setBusy(false);
    }
  }

  function beginTripEdit(trip: Trip) {
    setTripEditId(trip.id);
    setTripForm({
      warehouse_id: trip.warehouse_id,
      driver_user_id: trip.driver_user_id,
      vehicle_id: trip.vehicle_id,
      scheduled_start_at: localInput(trip.scheduled_start_at),
      scheduled_end_at: localInput(trip.scheduled_end_at),
      allocation_ids: trip.allocations.map((allocation) => allocation.id),
    });
  }

  async function saveTrip(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const payload = {
        ...tripForm,
        scheduled_start_at: toIso(tripForm.scheduled_start_at),
        scheduled_end_at: toIso(tripForm.scheduled_end_at),
      };
      const current = tripEditId
        ? trips.find((trip) => trip.id === tripEditId)
        : undefined;
      const saved = current
        ? await transportApi.updateTrip(current.id, {
            ...payload,
            expected_version: current.version,
          })
        : await transportApi.createTrip(payload);
      storeTrip(saved);
      setTripForm(emptyTrip);
      setTripEditId(null);
      setNotice(
        current ? "Đã cập nhật kế hoạch chuyến." : "Đã tạo chuyến nháp.",
      );
      await loadResources();
    } catch (err) {
      setError(errorText(err, "Không thể lưu chuyến."));
    } finally {
      setBusy(false);
    }
  }

  async function transition(action: "ready" | "cancel" | "start" | "complete") {
    if (!selectedTrip) return;
    if (action === "cancel" && !cancelReason.trim()) {
      setError("Hãy nhập lý do hủy chuyến.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const saved =
        action === "ready"
          ? await transportApi.readyTrip(selectedTrip.id, selectedTrip.version)
          : action === "cancel"
            ? await transportApi.cancelTrip(
                selectedTrip.id,
                selectedTrip.version,
                cancelReason.trim(),
              )
            : action === "start"
              ? await transportApi.startTrip(
                  selectedTrip.id,
                  selectedTrip.version,
                )
              : await transportApi.completeTrip(
                  selectedTrip.id,
                  selectedTrip.version,
                );
      storeTrip(saved);
      setCancelReason("");
      setNotice("Đã cập nhật trạng thái chuyến.");
      if (coordinator) await loadResources();
    } catch (err) {
      setError(errorText(err, "Không thể cập nhật chuyến."));
    } finally {
      setBusy(false);
    }
  }

  function updateDelivery(
    itemId: string,
    field: keyof DeliveryDraft,
    value: string,
  ) {
    setDeliveryDraft((drafts) => {
      const current = drafts[itemId];
      if (!current) return drafts;
      const next = { ...current, [field]: value } as DeliveryDraft;
      if (field === "outcome" && value === "FAILED") next.delivered = "0";
      const item = selectedTrip?.allocations
        .flatMap((allocation) => allocation.items)
        .find((candidate) => candidate.id === itemId);
      if (field === "outcome" && value === "FULL" && item)
        next.delivered = String(item.remaining_quantity);
      return { ...drafts, [itemId]: next };
    });
  }

  async function report(allocation: TripAllocation) {
    if (!selectedTrip) return;
    const items = allocation.items.filter(
      (item) => item.remaining_quantity > 0,
    );
    const invalid = items.some((item) => {
      const draft = deliveryDraft[item.id];
      if (!draft || !Number.isInteger(Number(draft.delivered))) return true;
      const delivered = Number(draft.delivered);
      return (
        (draft.outcome === "FULL" && delivered !== item.remaining_quantity) ||
        (draft.outcome === "PARTIAL" &&
          (delivered <= 0 ||
            delivered >= item.remaining_quantity ||
            !draft.reason.trim())) ||
        (draft.outcome === "FAILED" &&
          (delivered !== 0 || !draft.reason.trim()))
      );
    });
    if (invalid) {
      setError(
        "Số lượng hoặc kết quả giao chưa hợp lệ; giao một phần hoặc thất bại cần ghi rõ lý do.",
      );
      return;
    }
    const lines = items.map((item) => {
      const draft = deliveryDraft[item.id]!;
      return {
        allocation_item_id: item.id,
        outcome: draft.outcome,
        delivered_quantity: Number(draft.delivered),
        ...(draft.reason.trim() ? { reason: draft.reason.trim() } : {}),
      };
    });
    const payload = { allocation_id: allocation.id, lines };
    const signature = JSON.stringify(payload);
    const previous = attemptKeys[allocation.id];
    const key =
      previous?.signature === signature
        ? previous.key
        : globalThis.crypto.randomUUID();
    setAttemptKeys((keys) => ({
      ...keys,
      [allocation.id]: { key, signature },
    }));
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await transportApi.reportDelivery(
        selectedTrip.id,
        key,
        payload,
      );
      storeTrip(result.trip);
      setAttemptKeys((keys) => {
        const next = { ...keys };
        delete next[allocation.id];
        return next;
      });
      setNotice(`Đã ghi nhận kết quả giao (${result.attempt_id}).`);
    } catch (err) {
      setError(errorText(err, "Không thể ghi nhận kết quả giao."));
    } finally {
      setBusy(false);
    }
  }

  const selectedPayloadPercent = useMemo(() => {
    if (
      !selectedTrip ||
      !/^\d+$/.test(selectedTrip.max_payload_grams) ||
      !/^\d+$/.test(selectedTrip.payload_grams)
    )
      return "0";
    const maximum = BigInt(selectedTrip.max_payload_grams);
    if (maximum <= 0n) return "0";
    return (
      (BigInt(selectedTrip.payload_grams) * 100n + maximum / 2n) /
      maximum
    ).toString(10);
  }, [selectedTrip]);

  const canComplete =
    selectedTrip?.allocations.every((allocation) =>
      allocation.items.every(
        (item) =>
          item.remaining_quantity === 0 ||
          item.last_outcome === "PARTIAL" ||
          item.last_outcome === "FAILED",
      ),
    ) ?? false;

  if (loading && (!coordinator || transportTab === "trips"))
    return (
      <section className="ops-card" role="status">
        Đang tải điều phối vận chuyển…
      </section>
    );

  return (
    <section className="management-page" aria-labelledby="transport-title">
      <div className="content-head">
        <div>
          <span className="eyebrow">
            <span className="dot" /> ĐIỀU PHỐI ĐỘI XE & LỘ TRÌNH
          </span>
          <h1 id="transport-title">Điều phối chuyến giao</h1>
          <p>
            {coordinator
              ? "Quản lý đội xe, hồ sơ tài xế, ghép lô hàng xuất kho vào chuyến hoặc bàn giao đối tác Carrier."
              : "Tiếp nhận lộ trình chuyến giao được phân công và ghi nhận kết quả thực tế tại điểm nhận."}
          </p>
        </div>
        {coordinator && (
          <div role="tablist" aria-label="Chế độ vận chuyển">
            <button
              type="button"
              role="tab"
              aria-selected={transportTab === "trips"}
              className={
                transportTab === "trips"
                  ? "primary-button compact"
                  : "secondary-button"
              }
              onClick={() => setTransportTab("trips")}
            >
              Chuyến giao nội bộ
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={transportTab === "carrier"}
              className={
                transportTab === "carrier"
                  ? "primary-button compact"
                  : "secondary-button"
              }
              onClick={() => setTransportTab("carrier")}
            >
              Vận đơn & bàn giao (Carrier)
            </button>
          </div>
        )}
      </div>
      {coordinator && transportTab === "carrier" ? (
        <CarrierHandoverPanel />
      ) : (
        <>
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
          <section className="ops-card">
            <div className="ops-card__header">
              <div>
                <h2>Phương tiện vận tải</h2>
                <p className="ops-card__desc">
                  Khai báo biển số và tải trọng tối đa (gram) để hệ thống kiểm
                  soát quá tải khi ghép chuyến.
                </p>
              </div>
            </div>
            <form onSubmit={saveVehicle}>
              <div className="ops-grid">
                <label>
                  Mã xe
                  <input
                    aria-label="Mã xe"
                    required
                    placeholder="Ví dụ: XE-01"
                    value={vehicleForm.vehicle_code}
                    onChange={(event) =>
                      setVehicleForm((form) => ({
                        ...form,
                        vehicle_code: event.target.value,
                      }))
                    }
                  />
                </label>
                <label>
                  Biển số
                  <input
                    aria-label="Biển số"
                    required
                    placeholder="Ví dụ: 29H-123.45"
                    value={vehicleForm.plate_number}
                    onChange={(event) =>
                      setVehicleForm((form) => ({
                        ...form,
                        plate_number: event.target.value,
                      }))
                    }
                  />
                </label>
                <label>
                  Tải trọng tối đa (gram)
                  <input
                    aria-label="Tải trọng gram"
                    required
                    inputMode="numeric"
                    placeholder="Ví dụ: 1500000"
                    value={vehicleForm.max_payload_grams}
                    onChange={(event) =>
                      setVehicleForm((form) => ({
                        ...form,
                        max_payload_grams: event.target.value,
                      }))
                    }
                  />
                </label>
                {vehicleEditId && (
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={vehicleForm.active}
                      onChange={(event) =>
                        setVehicleForm((form) => ({
                          ...form,
                          active: event.target.checked,
                        }))
                      }
                    />{" "}
                    Đang hoạt động
                  </label>
                )}
              </div>
              <div className="ops-card__footer">
                {vehicleEditId ? (
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() => {
                      setVehicleEditId(null);
                      setVehicleForm(emptyVehicle);
                    }}
                  >
                    Hủy sửa
                  </button>
                ) : (
                  <span className="ops-card__desc">
                    Phương tiện mới mặc định ở trạng thái sẵn sàng hoạt động.
                  </span>
                )}
                <div className="ops-card__footer-end">
                  <button
                    className="primary-button compact"
                    disabled={busy}
                    type="submit"
                  >
                    {vehicleEditId ? "Lưu phương tiện" : "Thêm phương tiện"}
                  </button>
                </div>
              </div>
            </form>

            <div style={{ marginTop: "16px" }}>
              {vehicles.length === 0 ? (
                <EmptyState
                  compact
                  title="Chưa có phương tiện nào được khai báo"
                  description="Thêm xe tải hoặc xe van để bắt đầu lập chuyến giao hàng."
                />
              ) : (
                <div className="table-scroll">
                  <table className="management-table">
                    <thead>
                      <tr>
                        <th scope="col">Mã xe</th>
                        <th scope="col">Biển kiểm soát</th>
                        <th scope="col" className="num-col">
                          Tải trọng
                        </th>
                        <th scope="col">Trạng thái</th>
                        <th scope="col">Khung giờ đã xếp lịch</th>
                        <th scope="col" className="num-col">
                          Thao tác
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {vehicles.map((vehicle) => (
                        <tr key={vehicle.id}>
                          <td>
                            <strong>{vehicle.vehicle_code}</strong>
                          </td>
                          <td>{vehicle.plate_number}</td>
                          <td className="num-col">
                            {grams(vehicle.max_payload_grams)}
                          </td>
                          <td>
                            <StatusBadge
                              tone={vehicle.active ? "success" : "danger"}
                              label={vehicle.active ? "Hoạt động" : "Ngừng"}
                            />
                          </td>
                          <td>
                            <BusyIntervals intervals={vehicle.busy_intervals} />
                          </td>
                          <td className="num-col">
                            <button
                              className="text-button"
                              type="button"
                              onClick={() => {
                                setVehicleEditId(vehicle.id);
                                setVehicleForm({
                                  vehicle_code: vehicle.vehicle_code,
                                  plate_number: vehicle.plate_number,
                                  max_payload_grams: vehicle.max_payload_grams,
                                  active: vehicle.active,
                                });
                              }}
                            >
                              Sửa xe {vehicle.vehicle_code}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          <section className="ops-card">
            <div className="ops-card__header">
              <div>
                <h2>Hồ sơ tài xế</h2>
                <p className="ops-card__desc">
                  Cập nhật số giấy phép lái xe và trạng thái sẵn sàng nhận
                  chuyến.
                </p>
              </div>
            </div>
            <div className="table-scroll">
              <table className="management-table">
                <thead>
                  <tr>
                    <th scope="col">Tài xế</th>
                    <th scope="col">Số giấy phép lái xe</th>
                    <th scope="col">Đang hoạt động</th>
                    <th scope="col">Khung giờ đã xếp lịch</th>
                    <th scope="col" className="num-col">
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {drivers.map((driver) => (
                    <tr key={driver.id}>
                      <td>
                        <strong>{driver.full_name}</strong>
                        <small className="transport-secondary">
                          {driver.username}
                        </small>
                      </td>
                      <td>
                        <input
                          aria-label={`Giấy phép của ${driver.full_name}`}
                          placeholder="Nhập số GPLX"
                          value={driverDraft[driver.id]?.license ?? ""}
                          onChange={(event) =>
                            setDriverDraft((drafts) => ({
                              ...drafts,
                              [driver.id]: {
                                license: event.target.value,
                                active:
                                  drafts[driver.id]?.active ?? driver.active,
                              },
                            }))
                          }
                        />
                      </td>
                      <td>
                        <input
                          aria-label={`Hoạt động ${driver.full_name}`}
                          type="checkbox"
                          checked={
                            driverDraft[driver.id]?.active ?? driver.active
                          }
                          onChange={(event) =>
                            setDriverDraft((drafts) => ({
                              ...drafts,
                              [driver.id]: {
                                license:
                                  drafts[driver.id]?.license ??
                                  driver.license_number ??
                                  "",
                                active: event.target.checked,
                              },
                            }))
                          }
                        />
                      </td>
                      <td>
                        <BusyIntervals intervals={driver.busy_intervals} />
                      </td>
                      <td className="num-col">
                        <button
                          className="secondary-button"
                          disabled={busy}
                          type="button"
                          onClick={() => void saveDriver(driver)}
                        >
                          Lưu tài xế
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="ops-card">
            <div className="ops-card__header">
              <div>
                <h2>{tripEditId ? "Sửa chuyến nháp" : "Lập chuyến mới"}</h2>
                <p className="ops-card__desc">
                  Chọn kho xuất phát, ghép các lô hàng đã xuất cùng kho và ấn
                  định khung giờ vận chuyển.
                </p>
              </div>
            </div>
            <form onSubmit={saveTrip}>
              <div className="ops-grid transport-trip-form">
                <label>
                  Kho xuất phát
                  <select
                    aria-label="Kho xuất phát"
                    required
                    value={tripForm.warehouse_id}
                    onChange={(event) =>
                      setTripForm((form) => ({
                        ...form,
                        warehouse_id: event.target.value,
                        allocation_ids: [],
                      }))
                    }
                  >
                    <option value="">Chọn điểm kho</option>
                    {warehouses.map((warehouse) => (
                      <option key={warehouse.id} value={warehouse.id}>
                        {warehouse.warehouse_code} · {warehouse.name}
                        {warehouse.active ? "" : " · Ngừng"}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Tài xế phụ trách
                  <select
                    aria-label="Tài xế chuyến"
                    required
                    value={tripForm.driver_user_id}
                    onChange={(event) =>
                      setTripForm((form) => ({
                        ...form,
                        driver_user_id: event.target.value,
                      }))
                    }
                  >
                    <option value="">Chọn tài xế</option>
                    {drivers
                      .filter((driver) => driver.active)
                      .map((driver) => (
                        <option key={driver.id} value={driver.id}>
                          {driver.full_name}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Phương tiện
                  <select
                    aria-label="Phương tiện chuyến"
                    required
                    value={tripForm.vehicle_id}
                    onChange={(event) =>
                      setTripForm((form) => ({
                        ...form,
                        vehicle_id: event.target.value,
                      }))
                    }
                  >
                    <option value="">Chọn xe tải / van</option>
                    {vehicles
                      .filter((vehicle) => vehicle.active)
                      .map((vehicle) => (
                        <option key={vehicle.id} value={vehicle.id}>
                          {vehicle.vehicle_code} · {vehicle.plate_number}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Giờ khởi hành dự kiến
                  <input
                    aria-label="Thời gian bắt đầu"
                    required
                    type="datetime-local"
                    value={tripForm.scheduled_start_at}
                    onChange={(event) =>
                      setTripForm((form) => ({
                        ...form,
                        scheduled_start_at: event.target.value,
                      }))
                    }
                  />
                </label>
                <label>
                  Giờ hoàn tất dự kiến
                  <input
                    aria-label="Thời gian kết thúc"
                    required
                    type="datetime-local"
                    value={tripForm.scheduled_end_at}
                    onChange={(event) =>
                      setTripForm((form) => ({
                        ...form,
                        scheduled_end_at: event.target.value,
                      }))
                    }
                  />
                </label>

                <fieldset className="transport-allocations">
                  <legend>Lô hàng đã xuất kho đủ điều kiện ghép chuyến</legend>
                  {eligible.length === 0 ? (
                    <p className="field-hint">
                      Chưa có lô hàng đã xuất kho nào chờ ghép chuyến tại kho
                      này.
                    </p>
                  ) : (
                    eligible.map((allocation) => (
                      <label key={allocation.id} className="checkbox-label">
                        <input
                          type="checkbox"
                          aria-label={`Chọn lô ${allocation.order_code}`}
                          checked={tripForm.allocation_ids.includes(
                            allocation.id,
                          )}
                          onChange={(event) =>
                            setTripForm((form) => ({
                              ...form,
                              allocation_ids: event.target.checked
                                ? [...form.allocation_ids, allocation.id]
                                : form.allocation_ids.filter(
                                    (id) => id !== allocation.id,
                                  ),
                            }))
                          }
                        />{" "}
                        <strong>{allocation.order_code}</strong> ·{" "}
                        {allocation.items
                          .map(
                            (item) =>
                              `${item.product_code}: ${item.quantity} ${item.unit}`,
                          )
                          .join(", ")}
                      </label>
                    ))
                  )}
                </fieldset>
              </div>

              <div className="ops-card__footer">
                {tripEditId ? (
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() => {
                      setTripEditId(null);
                      setTripForm(emptyTrip);
                    }}
                  >
                    Hủy sửa
                  </button>
                ) : (
                  <span className="ops-card__desc">
                    Đã chọn {tripForm.allocation_ids.length} lô hàng đưa vào
                    chuyến.
                  </span>
                )}
                <div className="ops-card__footer-end">
                  <button
                    className="primary-button compact"
                    disabled={busy || tripForm.allocation_ids.length === 0}
                    type="submit"
                  >
                    {tripEditId ? "Lưu kế hoạch" : "Tạo chuyến nháp"}
                  </button>
                </div>
              </div>
            </form>
          </section>
        </>
      )}

      <section className="ops-card transport-workspace">
        <div className="transport-trip-list">
          <h2>{coordinator ? "Danh sách chuyến" : "Chuyến của tôi"}</h2>
          {trips.length === 0 ? (
            <EmptyState
              compact
              title="Chưa có chuyến phù hợp"
              description="Các chuyến giao được tạo sẽ hiển thị tại cột này."
            />
          ) : (
            trips.map((trip) => (
              <TripSummary
                key={trip.id}
                trip={trip}
                selected={trip.id === selectedTripId}
                onSelect={() => setSelectedTripId(trip.id)}
              />
            ))
          )}
        </div>
        <div className="transport-trip-detail">
          {!selectedTrip ? (
            <EmptyState
              title="Chọn một chuyến giao để xem chi tiết"
              description="Thông tin phương tiện, tải trọng và từng điểm giao hàng sẽ hiển thị tại đây."
            />
          ) : (
            <>
              <header>
                <div>
                  <StatusBadge
                    status={selectedTrip.status}
                    label={
                      TRIP_STATUS_LABELS[selectedTrip.status] ??
                      selectedTrip.status
                    }
                  />
                  <h2>{selectedTrip.trip_code}</h2>
                  <p style={{ margin: 0, fontSize: "13px", color: "var(--muted)" }}>
                    Kho {selectedTrip.warehouse_code} · Xe{" "}
                    {selectedTrip.vehicle_code} ({selectedTrip.plate_number}) ·
                    Tài xế {selectedTrip.driver_name}
                  </p>
                </div>
                <span className="role-pill">
                  Tải trọng: {grams(selectedTrip.payload_grams)} /{" "}
                  {grams(selectedTrip.max_payload_grams)} (
                  {selectedPayloadPercent}%)
                </span>
              </header>
              <p style={{ fontSize: "13px", margin: "12px 0" }}>
                <strong>Khung giờ vận hành:</strong>{" "}
                {displayTime(selectedTrip.scheduled_start_at)} →{" "}
                {displayTime(selectedTrip.scheduled_end_at)}
              </p>

              {selectedTrip.allocations.map((allocation) => (
                <article className="transport-delivery" key={allocation.id}>
                  <h3>
                    Đơn {allocation.order_code} · {allocation.recipient_name}
                  </h3>
                  <p>
                    {allocation.delivery_address}
                    {allocation.recipient_phone
                      ? ` · ĐT: ${allocation.recipient_phone}`
                      : ""}
                    {allocation.expected_delivery_at
                      ? ` · Hạn giao ${displayTime(allocation.expected_delivery_at)}`
                      : ""}
                  </p>
                  <div className="table-scroll">
                    <table className="management-table">
                      <thead>
                        <tr>
                          <th scope="col">Hàng hóa</th>
                          <th scope="col" className="num-col">
                            Đã giao
                          </th>
                          <th scope="col" className="num-col">
                            Còn lại
                          </th>
                          {!coordinator &&
                            selectedTrip.status === "IN_TRANSIT" && (
                              <>
                                <th scope="col">Kết quả giao</th>
                                <th scope="col">Số thực giao</th>
                                <th scope="col">Lý do ngoại lệ</th>
                              </>
                            )}
                        </tr>
                      </thead>
                      <tbody>
                        {allocation.items.map((item) => {
                          const draft = deliveryDraft[item.id];
                          return (
                            <tr key={item.id}>
                              <td>
                                <strong>{item.product_code}</strong> ·{" "}
                                {item.product_name} ({item.quantity} {item.unit}
                                )
                              </td>
                              <td className="num-col">
                                {item.delivered_quantity}
                              </td>
                              <td className="num-col">
                                {item.remaining_quantity}
                              </td>
                              {!coordinator &&
                                selectedTrip.status === "IN_TRANSIT" &&
                                item.remaining_quantity > 0 &&
                                draft && (
                                  <>
                                    <td>
                                      <select
                                        aria-label={`Kết quả ${item.product_code}`}
                                        value={draft.outcome}
                                        onChange={(event) =>
                                          updateDelivery(
                                            item.id,
                                            "outcome",
                                            event.target.value,
                                          )
                                        }
                                      >
                                        <option value="FULL">Giao đủ</option>
                                        <option value="PARTIAL">
                                          Giao một phần
                                        </option>
                                        <option value="FAILED">
                                          Giao thất bại
                                        </option>
                                      </select>
                                    </td>
                                    <td>
                                      <input
                                        aria-label={`Số giao ${item.product_code}`}
                                        type="number"
                                        min="0"
                                        max={item.remaining_quantity}
                                        disabled={draft.outcome !== "PARTIAL"}
                                        value={draft.delivered}
                                        onChange={(event) =>
                                          updateDelivery(
                                            item.id,
                                            "delivered",
                                            event.target.value,
                                          )
                                        }
                                      />
                                    </td>
                                    <td>
                                      <input
                                        aria-label={`Lý do ${item.product_code}`}
                                        disabled={draft.outcome === "FULL"}
                                        placeholder="Ghi rõ lý do giao thiếu/thất bại"
                                        value={draft.reason}
                                        onChange={(event) =>
                                          updateDelivery(
                                            item.id,
                                            "reason",
                                            event.target.value,
                                          )
                                        }
                                      />
                                    </td>
                                  </>
                                )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  {!coordinator &&
                    selectedTrip.status === "IN_TRANSIT" &&
                    allocation.items.some(
                      (item) => item.remaining_quantity > 0,
                    ) && (
                      <div className="ops-card__footer">
                        <div className="ops-card__footer-end">
                          <button
                            className="primary-button compact"
                            disabled={busy}
                            type="button"
                            onClick={() => void report(allocation)}
                          >
                            Ghi kết quả {allocation.order_code}
                          </button>
                        </div>
                      </div>
                    )}
                </article>
              ))}

              {coordinator ? (
                <>
                  {selectedTrip.status === "DRAFT" && (
                    <div className="ops-card__footer">
                      <button
                        className="secondary-button"
                        type="button"
                        onClick={() => beginTripEdit(selectedTrip)}
                      >
                        Chỉnh kế hoạch
                      </button>
                      <div className="ops-card__footer-end">
                        <button
                          className="primary-button compact"
                          disabled={busy}
                          type="button"
                          onClick={() => void transition("ready")}
                        >
                          Đánh dấu sẵn sàng
                        </button>
                      </div>
                    </div>
                  )}

                  {(selectedTrip.status === "DRAFT" ||
                    selectedTrip.status === "READY") && (
                    <div className="exception-panel">
                      <div className="exception-panel__head">
                        <strong>Thao tác ngoại lệ · Hủy chuyến giao</strong>
                        <p>
                          Giải phóng phương tiện, tài xế và trả các lô hàng về
                          trạng thái chờ lập chuyến mới.
                        </p>
                      </div>
                      <div className="ops-grid ops-grid--2">
                        <label>
                          Lý do hủy chuyến
                          <input
                            aria-label="Lý do hủy chuyến"
                            placeholder="Ghi rõ lý do điều chỉnh hoặc sự cố xe"
                            value={cancelReason}
                            onChange={(event) =>
                              setCancelReason(event.target.value)
                            }
                          />
                        </label>
                        <div className="exception-panel__actions">
                          <button
                            className="danger-button"
                            disabled={busy}
                            type="button"
                            onClick={() => void transition("cancel")}
                          >
                            Hủy chuyến
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                (selectedTrip.status === "READY" ||
                  selectedTrip.status === "IN_TRANSIT") && (
                  <div className="ops-card__footer">
                    <span className="ops-card__desc">
                      {selectedTrip.status === "READY"
                        ? "Xác nhận đã nhận đủ kiện hàng lên xe để xuất phát."
                        : "Hoàn tất chuyến sau khi đã ghi nhận kết quả cho mọi điểm giao."}
                    </span>
                    <div className="ops-card__footer-end">
                      {selectedTrip.status === "READY" && (
                        <button
                          className="primary-button compact"
                          disabled={busy}
                          type="button"
                          onClick={() => void transition("start")}
                        >
                          Bắt đầu chuyến
                        </button>
                      )}
                      {selectedTrip.status === "IN_TRANSIT" && (
                        <button
                          className="primary-button compact"
                          disabled={busy || !canComplete}
                          type="button"
                          onClick={() => void transition("complete")}
                        >
                          Hoàn tất chuyến
                        </button>
                      )}
                    </div>
                  </div>
                )
              )}
            </>
          )}
        </div>
      </section>
        </>
      )}
    </section>
  );
}
