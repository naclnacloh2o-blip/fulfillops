const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { after, before, test } = require("node:test");
const { performance } = require("node:perf_hooks");
const { setup } = require("./fulfillment-fixture.cjs");

const { login, post, request, rows } = setup(after);
let coordinator;
let products;
const prefix = `csv-${randomUUID().slice(0, 8)}`;

function form(text, name = "orders.csv") {
  const data = new FormData();
  data.append("file", new Blob([text], { type: "text/csv" }), name);
  return data;
}

async function importCsv(text, expected = 201) {
  return request("/order-imports/csv", expected, {
    method: "POST",
    session: coordinator,
    form: form(text),
  });
}

before(async () => {
  coordinator = await login("coordinator01");
  products = [];
  for (let index = 0; index < 3; index += 1) {
    products.push(await post("/products", coordinator, {
      product_code: `${prefix}-p${index}`,
      name: `Sản phẩm CSV ${index}`,
      unit: "cai",
      current_unit_price_vnd: "1000",
      unit_weight_kg: "0.500",
    }));
  }
});

test("TC-027: CSV sáu cột gom nhiều dòng, lưu số điện thoại và vẫn nhận mẫu Sprint 2", async () => {
  const header = "order_code,recipient_name,recipient_phone,delivery_address,product_code,quantity";
  const multiCode = `${prefix}-multi`;
  const csv = [
    header,
    `${multiCode},Khách nhiều dòng,0901234567,10 Lê Lợi,${products[0].product_code},1`,
    `${multiCode},Khách nhiều dòng,0901234567,10 Lê Lợi,${products[1].product_code},2`,
    `${multiCode},Khách nhiều dòng,0901234567,10 Lê Lợi,${products[2].product_code},3`,
    `${prefix}-single-a,Khách A,+84 912 345 678,20 Trần Phú,${products[0].product_code},1`,
    `${prefix}-single-b,Khách B,0912345678,30 Nguyễn Trãi,${products[1].product_code},1`,
  ].join("\n");
  const imported = await importCsv(csv);
  assert.equal(imported.created_order_count, 3);
  assert.equal(imported.created_item_count, 5);
  const saved = await rows(
    "SELECT order_code,recipient_phone,item_type_count,status,source FROM orders WHERE import_batch_id=$1 ORDER BY order_code",
    [imported.import_batch_id],
  );
  assert.equal(saved.length, 3);
  assert.equal(saved.find((row) => row.order_code === multiCode).item_type_count, 3);
  assert.equal(saved.find((row) => row.order_code === multiCode).recipient_phone, "0901234567");
  assert.ok(saved.every((row) => row.status === "DRAFT" && row.source === "CSV_IMPORT"));

  const legacyCode = `${prefix}-legacy`;
  const legacy = await importCsv([
    "order_code,recipient_name,delivery_address,product_code,quantity",
    `${legacyCode},Khách Sprint 2,Địa chỉ cũ,${products[0].product_code},1`,
  ].join("\n"));
  assert.equal((await rows("SELECT recipient_phone FROM orders WHERE import_batch_id=$1", [legacy.import_batch_id]))[0].recipient_phone, null);
});

test("TC-028: thiếu hoặc mâu thuẫn số điện thoại rollback toàn bộ file", async () => {
  const header = "order_code,recipient_name,recipient_phone,delivery_address,product_code,quantity";
  for (const [suffix, records, expectedReason] of [
    ["missing", [
      `${prefix}-bad-missing,Khách A,,Địa chỉ,${products[0].product_code},1`,
      `${prefix}-would-write,Khách B,0901234567,Địa chỉ,${products[1].product_code},1`,
    ], "INVALID_RECIPIENT_PHONE"],
    ["mismatch", [
      `${prefix}-bad-mismatch,Khách A,0901234567,Địa chỉ,${products[0].product_code},1`,
      `${prefix}-bad-mismatch,Khách A,0912345678,Địa chỉ,${products[1].product_code},1`,
    ], "ORDER_RECIPIENT_PHONE_MISMATCH"],
  ]) {
    const result = await importCsv([header, ...records].join("\n"), 422);
    assert.equal(result.code, "CSV_VALIDATION_FAILED", suffix);
    assert.ok(result.details.some((item) => item.reason === expectedReason), suffix);
  }
  const count = await rows("SELECT count(*)::int AS count FROM orders WHERE order_code LIKE $1", [`${prefix}-bad-%`]);
  assert.equal(count[0].count, 0);
  const wouldWrite = await rows("SELECT count(*)::int AS count FROM orders WHERE order_code=$1", [`${prefix}-would-write`]);
  assert.equal(wouldWrite[0].count, 0);
});

test("TC-060: API nhập 5.000 dòng sáu cột trong tối đa 30 giây", async (context) => {
  const header = "order_code,recipient_name,recipient_phone,delivery_address,product_code,quantity";
  const records = Array.from({ length: 5_000 }, (_, index) =>
    `${prefix}-perf-${String(index).padStart(4, "0")},Khách ${index},0901234567,Địa chỉ ${index},${products[0].product_code},1`,
  );
  const started = performance.now();
  const imported = await importCsv([header, ...records].join("\n"));
  const elapsed = performance.now() - started;
  context.diagnostic(`CSV 5.000 dòng qua API/PostgreSQL: ${elapsed.toFixed(0)} ms`);
  assert.ok(elapsed <= 30_000, `CSV vượt 30 giây: ${elapsed.toFixed(0)} ms`);
  assert.equal(imported.created_order_count, 5_000);
  const count = await rows("SELECT count(*)::int AS count FROM orders WHERE import_batch_id=$1 AND recipient_phone='0901234567'", [imported.import_batch_id]);
  assert.equal(count[0].count, 5_000);
});
