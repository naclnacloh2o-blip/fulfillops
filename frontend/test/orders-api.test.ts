import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../src/shared/api/client";
import {
  ordersApi,
  type CatalogProductOption,
} from "../src/features/orders/orders-api";

globalThis.location = { protocol: "http:" } as Location;
globalThis.document = { cookie: "" } as Document;
globalThis.window = new EventTarget() as Window & typeof globalThis;

function product(id: string): CatalogProductOption {
  return {
    id,
    product_code: `sp-${id}`,
    name: `Sản phẩm ${id}`,
    unit: "cai",
    current_unit_price_vnd: "1000",
    unit_weight_kg: null,
    active: true,
  };
}

test("catalog đơn hàng tải đủ mọi trang sản phẩm", async () => {
  const requestedPaths: string[] = [];
  globalThis.fetch = async (input) => {
    const path = String(input);
    requestedPaths.push(path);
    const page = path.includes("page=2") ? 2 : 1;
    return new Response(
      JSON.stringify({
        items: page === 1 ? [product("1"), product("2")] : [product("3")],
        pagination: {
          page,
          page_size: 100,
          total_items: 3,
          total_pages: 2,
        },
      }),
      { status: 200 },
    );
  };

  const products = await ordersApi.listCatalogProducts();

  assert.deepEqual(
    products.map(({ id }) => id),
    ["1", "2", "3"],
  );
  assert.deepEqual(requestedPaths, [
    "/api/products?page=1&page_size=100",
    "/api/products?page=2&page_size=100",
  ]);
});

test("catalog đơn hàng báo lỗi nếu một trang sau không tải được", async () => {
  globalThis.fetch = async (input) => {
    const path = String(input);
    if (path.includes("page=2")) {
      return new Response(
        JSON.stringify({
          code: "CATALOG_FAILED",
          message: "Không tải được trang 2",
        }),
        { status: 503 },
      );
    }
    return new Response(
      JSON.stringify({
        items: [product("1")],
        pagination: {
          page: 1,
          page_size: 100,
          total_items: 101,
          total_pages: 2,
        },
      }),
      { status: 200 },
    );
  };

  await assert.rejects(
    ordersApi.listCatalogProducts(),
    (error) =>
      error instanceof ApiError &&
      error.status === 503 &&
      error.code === "CATALOG_FAILED",
  );
});

test("Sprint 1 TC-037 API đơn hàng gửi batch, expected_version, lý do hủy và phân trang audit", async () => {
  const requests: Array<{ path: string; method: string; body?: string }> = [];
  globalThis.fetch = async (input, init) => {
    requests.push({
      path: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(
      JSON.stringify(
        String(input).includes("/audit")
          ? { items: [], pagination: { page: 2, page_size: 20, total_items: 0, total_pages: 2 } }
          : String(input).startsWith("/api/orders?")
            ? { items: [], pagination: { page: 1, page_size: 20, total_items: 0, total_pages: 0 } }
            : { id: "o1", order_code: "DH-01", status: "DRAFT", item_type_count: 1, items: [] },
      ),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  };

  await ordersApi.listOrders({ page: 1, page_size: 20, import_batch_id: "11111111-1111-4111-8111-111111111111" });
  await ordersApi.updateOrder("o1", {
    recipient_name: "Người nhận",
    expected_version: 7,
    reason: "Sửa tên theo yêu cầu khách",
  });
  await ordersApi.cancelOrder("o1");
  await ordersApi.cancelOrder("o1", "Khách yêu cầu");
  await ordersApi.getAudit("o1", 2);

  assert.ok(requests[0].path.includes("import_batch_id=11111111-1111-4111-8111-111111111111"));
  assert.deepEqual(JSON.parse(requests[1].body!), {
    recipient_name: "Người nhận",
    expected_version: 7,
    reason: "Sửa tên theo yêu cầu khách",
  });
  assert.equal(requests[2].body, undefined);
  assert.deepEqual(JSON.parse(requests[3].body!), { reason: "Khách yêu cầu" });
  assert.equal(requests[4].path, "/api/orders/o1/audit?page=2&page_size=20");
});

test("B14 TC-028: hướng dẫn thử lại theo mã tra cứu, không phản chiếu lỗi lưu", async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ message: "SQL secret" }),
    { status: 500, headers: { "X-Request-Id": "test-b14" } });
  await assert.rejects(ordersApi.importCsv(new File(["a"], "a.csv")), /thử lại.*test-b14/i);
});
