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
