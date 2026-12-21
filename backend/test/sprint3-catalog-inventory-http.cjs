const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { after, before, test } = require("node:test");
const { setup } = require("./fulfillment-fixture.cjs");

const { login, get, post, patch, request, rows } = setup(after);
let coordinator;
let staff;
let admin;
let product;
let assignedWarehouse;
let otherWarehouse;
const key = `s3-${randomUUID().slice(0, 8)}`;

before(async () => {
  coordinator = await login("coordinator01");
  staff = await login("warehouse01");
  const adminId = randomUUID();
  const adminUsername = `qa-admin-${adminId.slice(0, 8)}`;
  await rows(
    "INSERT INTO users(id,username,password_hash,role,active,version,updated_at) SELECT $1,$2,password_hash,'ADMIN',true,1,now() FROM users WHERE username='coordinator01'",
    [adminId, adminUsername],
  );
  admin = await login(adminUsername);
  product = await post("/products", coordinator, {
    product_code: `${key}-sp`, name: "Sản phẩm Sprint 3", unit: "cai",
    current_unit_price_vnd: "1000", unit_weight_kg: "0.500",
  });
  assignedWarehouse = await post("/warehouses", coordinator, {
    warehouse_code: `${key}-a`, name: "Kho Sprint 3 A", address: "Địa chỉ A",
  });
  otherWarehouse = await post("/warehouses", coordinator, {
    warehouse_code: `${key}-b`, name: "Kho Sprint 3 B", address: "Địa chỉ B",
  });
  await patch(`/fulfillment/staff/${staff.id}`, coordinator, { warehouse_id: assignedWarehouse.id });
});

test("UC-06/08: API giới hạn kho và tồn theo kho được phân công", async () => {
  const warehouses = await get("/warehouses?page=1&page_size=20", staff);
  assert.deepEqual(warehouses.items.map((row) => row.id), [assignedWarehouse.id]);
  await get(`/warehouses/${otherWarehouse.id}`, staff, 403);
  await get(`/warehouses/${otherWarehouse.id}/inventory`, staff, 403);
  assert.equal((await get(`/warehouses/${assignedWarehouse.id}`, staff)).id, assignedWarehouse.id);
});

test("UC-09/10: lý do bắt buộc, inactive vẫn kiểm kê và bộ lọc lịch sử hoạt động", async () => {
  const path = `/warehouses/${assignedWarehouse.id}/inventory/${product.id}`;
  assert.equal((await request(path, 422, { method: "PUT", session: coordinator, body: { quantity: 5, expected_version: 0 } })).code, "VALIDATION_FAILED");
  const initialized = await request(path, 200, { method: "PUT", session: coordinator, body: { quantity: 5, expected_version: 0, reason: "Kiểm kê đầu kỳ" } });
  assert.equal(initialized.available_quantity, 5);
  assert.equal((await patch(`/products/${product.id}`, coordinator, { active: false }, 409)).code, "CATALOG_CONFIRMATION_REQUIRED");
  await patch(`/products/${product.id}`, coordinator, { active: false, acknowledge_warnings: true });
  const adjusted = await request(path, 200, { method: "PUT", session: coordinator, body: { quantity: 7, expected_version: initialized.version, reason: "Kiểm kê hàng ngừng kinh doanh" } });
  assert.equal(adjusted.quantity, 7);
  const movements = await get(`${path}/movements?movement_type=ADJUST&from=2020-01-01T00:00:00.000Z&to=2099-01-01T00:00:00.000Z`, coordinator);
  assert.equal(movements.items.length, 1);
  assert.equal(movements.items[0].reason, "Kiểm kê hàng ngừng kinh doanh");
});

test("UC-04: Admin quản lý đối tác, mã bất biến, không có hạn mức lô và chống ghi đè", async () => {
  const created = await post("/admin/carriers", admin, { code: `${key}-vc`, name: "Đối tác Sprint 3" });
  assert.equal("daily_lot_limit" in created, false);
  const dueAt = new Date(Date.now() + 86_400_000).toISOString();
  const eligibleList = await get(`/carrier-demo/carriers/eligible?handover_due_at=${encodeURIComponent(dueAt)}`, coordinator);
  const eligibleEntry = eligibleList.items.find((entry) => entry.id === created.id);
  assert.ok(eligibleEntry);
  assert.equal("daily_lot_limit" in eligibleEntry, false);
  assert.equal((await post("/admin/carriers", admin, { code: created.code, name: "Trùng" }, 409)).code, "CARRIER_CODE_DUPLICATE");
  const disabled = await patch(`/admin/carriers/${created.id}`, admin, { active: false, expected_version: created.version });
  assert.equal(disabled.active, false);
  assert.equal((await patch(`/admin/carriers/${created.id}`, admin, { name: "Bản cũ", expected_version: created.version }, 409)).code, "CONCURRENT_UPDATE");
  const list = await get(`/admin/carriers?q=${encodeURIComponent(created.code)}&active=false`, admin);
  assert.equal(list.items[0].id, created.id);
  await get("/admin/carriers", coordinator, 403);
  const audit = await rows("SELECT action FROM audit_logs WHERE entity_type='CARRIER' AND entity_id=$1 ORDER BY created_at", [created.id]);
  assert.deepEqual(audit.map((row) => row.action), ["CARRIER_CREATED", "CARRIER_UPDATED"]);
});
