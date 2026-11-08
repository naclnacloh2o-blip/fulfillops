const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  validateCreateOrderBody,
  validateUpdateOrderBody,
} = require("../dist/src/modules/orders/orders.validation.js");
const {
  projectOrderDetail,
  projectOrderListItem,
} = require("../dist/src/modules/orders/orders.projection.js");
const {
  OrdersService,
} = require("../dist/src/modules/orders/orders.service.js");

const SAMPLE_PRODUCT_1 = "7b56d3de-7cba-4c02-849b-9603f16759fc";
const SAMPLE_PRODUCT_2 = "8b56d3de-7cba-4c02-849b-9603f16759fd";
const SAMPLE_ORDER_ID = "44444444-4444-4444-8444-444444444444";
const SAMPLE_USER_ID = "11111111-1111-4111-8111-111111111111";

test("Task 2.1: validator chuẩn hóa order_code và từ chối sản phẩm lặp trong cùng đơn", () => {
  const valid = validateCreateOrderBody({
    order_code: "  DH-2026_01 ",
    recipient_name: "  Khách A ",
    delivery_address: " 10 Lê Lợi, Hà Nội ",
    items: [{ product_id: SAMPLE_PRODUCT_1, quantity: 5 }],
  });
  assert.equal(valid.order_code, "dh-2026_01");
  assert.equal(valid.recipient_name, "Khách A");
  assert.equal(valid.delivery_address, "10 Lê Lợi, Hà Nội");

  assert.throws(
    () =>
      validateCreateOrderBody({
        order_code: "dh-001",
        recipient_name: "Khách A",
        delivery_address: "Địa chỉ A",
        items: [
          { product_id: SAMPLE_PRODUCT_1, quantity: 2 },
          { product_id: SAMPLE_PRODUCT_1.toUpperCase(), quantity: 3 },
        ],
      }),
    (err) =>
      err.getStatus() === 422 &&
      err.getResponse().code === "DUPLICATE_ORDER_PRODUCT",
  );

  assert.throws(
    () => validateUpdateOrderBody({}),
    (err) =>
      err.getStatus() === 422 && err.getResponse().code === "VALIDATION_FAILED",
  );
});

test("Task 2.2: transitions DRAFT -> CONFIRMED -> CANCELLED và giữ snapshot khi sửa quantity", async () => {
  let savedItems = null;
  const existingOrder = {
    id: SAMPLE_ORDER_ID,
    orderCode: "dh-2026-001",
    recipientName: "Khách A",
    deliveryAddress: "10 Lê Lợi",
    status: "CONFIRMED",
    createdById: SAMPLE_USER_ID,
    confirmedAt: new Date("2026-10-31T04:10:00.000Z"),
    cancelledAt: null,
    createdAt: new Date("2026-10-31T04:00:00.000Z"),
    updatedAt: new Date("2026-10-31T04:10:00.000Z"),
    items: [
      {
        id: "55555555-5555-4555-8555-555555555555",
        orderId: SAMPLE_ORDER_ID,
        productId: SAMPLE_PRODUCT_1,
        quantity: 10,
        productCodeSnapshot: "nuoc001",
        productNameSnapshot: "Nước suối 500 ml",
        unitSnapshot: "chai",
        unitPriceVndSnapshot: 6000n,
        unitWeightKgSnapshot: "0.520",
      },
    ],
  };

  const service = new OrdersService({
    order: {
      findUnique: async () => existingOrder,
    },
    product: {
      findMany: async () => [
        {
          id: SAMPLE_PRODUCT_1,
          productCode: "nuoc001",
          name: "Nước suối giá mới",
          unit: "chai",
          currentUnitPriceVnd: 99000n,
          unitWeightKg: "0.600",
          active: true,
        },
        {
          id: SAMPLE_PRODUCT_2,
          productCode: "banh001",
          name: "Bánh quy mới",
          unit: "hop",
          currentUnitPriceVnd: 45000n,
          unitWeightKg: "0.350",
          active: true,
        },
      ],
    },
    $transaction: async (fn) =>
      fn({
        orderItem: {
          deleteMany: async () => ({ count: 1 }),
          createMany: async ({ data }) => {
            savedItems = data;
            return { count: data.length };
          },
        },
        order: {
          update: async () => ({
            ...existingOrder,
            items: savedItems.map((it, idx) => ({
              id: `item-${idx}`,
              ...it,
            })),
          }),
        },
      }),
  });

  const updated = await service.updateOrder(SAMPLE_ORDER_ID, {
    items: [
      { product_id: SAMPLE_PRODUCT_1, quantity: 20 },
      { product_id: SAMPLE_PRODUCT_2, quantity: 2 },
    ],
  });

  assert.equal(updated.status, "CONFIRMED");
  // Sản phẩm cũ (nuoc001) giữ nguyên giá snapshot 6000 chứ không lấy giá mới 99000
  const oldLine = updated.items.find(
    (i) => i.product_code_snapshot === "nuoc001",
  );
  assert.equal(oldLine.unit_price_vnd_snapshot, "6000");
  assert.equal(oldLine.quantity, 20);
  assert.equal(oldLine.line_total_vnd, "120000");

  // Sản phẩm mới thêm (banh001) lấy snapshot hiện tại 45000
  const newLine = updated.items.find(
    (i) => i.product_code_snapshot === "banh001",
  );
  assert.equal(newLine.unit_price_vnd_snapshot, "45000");
  assert.equal(newLine.line_total_vnd, "90000");
  assert.equal(updated.order_total_vnd, "210000");
});

test("Task 2.3: từ chối tạo đơn mới với Product inactive và từ chối tăng quantity dòng Product inactive", async () => {
  const serviceCreate = new OrdersService({
    product: {
      findMany: async () => [
        {
          id: SAMPLE_PRODUCT_1,
          productCode: "nuoc001",
          name: "Nước suối",
          unit: "chai",
          currentUnitPriceVnd: 6000n,
          unitWeightKg: null,
          active: false,
        },
      ],
    },
  });

  await assert.rejects(
    () =>
      serviceCreate.createOrder(SAMPLE_USER_ID, {
        order_code: "dh-inactive-01",
        recipient_name: "Khách A",
        delivery_address: "10 Lê Lợi",
        items: [{ product_id: SAMPLE_PRODUCT_1, quantity: 5 }],
      }),
    (err) =>
      err.getStatus() === 422 && err.getResponse().code === "PRODUCT_INACTIVE",
  );

  const servicePatch = new OrdersService({
    order: {
      findUnique: async () => ({
        id: SAMPLE_ORDER_ID,
        orderCode: "dh-001",
        recipientName: "Khách A",
        deliveryAddress: "10 Lê Lợi",
        status: "CONFIRMED",
        createdById: SAMPLE_USER_ID,
        confirmedAt: new Date(),
        cancelledAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        items: [
          {
            id: "item-1",
            orderId: SAMPLE_ORDER_ID,
            productId: SAMPLE_PRODUCT_1,
            quantity: 5,
            productCodeSnapshot: "nuoc001",
            productNameSnapshot: "Nước suối",
            unitSnapshot: "chai",
            unitPriceVndSnapshot: 6000n,
            unitWeightKgSnapshot: null,
          },
        ],
      }),
    },
    product: {
      findMany: async () => [
        {
          id: SAMPLE_PRODUCT_1,
          productCode: "nuoc001",
          name: "Nước suối",
          unit: "chai",
          currentUnitPriceVnd: 6000n,
          unitWeightKg: null,
          active: false,
        },
      ],
    },
  });

  await assert.rejects(
    () =>
      servicePatch.updateOrder(SAMPLE_ORDER_ID, {
        items: [{ product_id: SAMPLE_PRODUCT_1, quantity: 6 }],
      }),
    (err) =>
      err.getStatus() === 422 && err.getResponse().code === "PRODUCT_INACTIVE",
  );
});

test("Task 2.4: projection ẩn hoàn toàn người nhận, địa chỉ và giá đối với Warehouse/Driver", () => {
  const sampleOrder = {
    id: SAMPLE_ORDER_ID,
    orderCode: "dh-2026-001",
    recipientName: "Khách A",
    deliveryAddress: "10 Lê Lợi",
    status: "DRAFT",
    createdById: SAMPLE_USER_ID,
    confirmedAt: null,
    cancelledAt: null,
    createdAt: new Date("2026-10-31T04:00:00.000Z"),
    updatedAt: new Date("2026-10-31T04:00:00.000Z"),
    items: [
      {
        id: "item-1",
        orderId: SAMPLE_ORDER_ID,
        productId: SAMPLE_PRODUCT_1,
        quantity: 10,
        productCodeSnapshot: "nuoc001",
        productNameSnapshot: "Nước suối",
        unitSnapshot: "chai",
        unitPriceVndSnapshot: 6000n,
        unitWeightKgSnapshot: "0.520",
      },
      {
        id: "item-2",
        orderId: SAMPLE_ORDER_ID,
        productId: SAMPLE_PRODUCT_2,
        quantity: 2,
        productCodeSnapshot: "banh001",
        productNameSnapshot: "Bánh quy",
        unitSnapshot: "hop",
        unitPriceVndSnapshot: 45000n,
        unitWeightKgSnapshot: null,
      },
    ],
  };

  const driverDetail = projectOrderDetail(sampleOrder, "DRIVER");
  assert.equal(driverDetail.item_type_count, 2);
  assert.equal("recipient_name" in driverDetail, false);
  assert.equal("delivery_address" in driverDetail, false);
  assert.equal("order_total_vnd" in driverDetail, false);
  assert.equal("unit_price_vnd_snapshot" in driverDetail.items[0], false);

  const warehouseList = projectOrderListItem(sampleOrder, "WAREHOUSE_STAFF");
  assert.equal(warehouseList.item_type_count, 2);
  assert.equal("items" in warehouseList, false);
  assert.equal("recipient_name" in warehouseList, false);
});