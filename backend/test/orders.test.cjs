const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");

function requireBuiltModule(moduleBaseName) {
  const candidates = [
    path.resolve(
      __dirname,
      "../dist/src/modules/orders",
      `${moduleBaseName}.js`,
    ),
    path.resolve(__dirname, "../dist/modules/orders", `${moduleBaseName}.js`),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return require(candidate);
    }
  }
  throw new Error(
    `Không tìm thấy file build cho ${moduleBaseName}. Hãy chạy "npm run build" trước khi chạy test.`,
  );
}

const { validateCreateOrderBody, validateUpdateOrderBody } =
  requireBuiltModule("orders.validation");
const { projectOrderDetail, projectOrderListItem } =
  requireBuiltModule("orders.projection");
const { decodeAndValidateCsvGroups } = requireBuiltModule("csv-import.parser");
const { OrdersService } = requireBuiltModule("orders.service");
const { parseMultipartSingleCsvFile } = requireBuiltModule("orders.controller");

test("multipart giữ chuỗi giống boundary bên trong CSV và từ chối phần kết bị thiếu", () => {
  const content = "order_code,recipient_name\r\nabc,Tên --boundary123x\r\n";
  const header =
    '--boundary123\r\nContent-Disposition: form-data; name="file"; filename="a.csv"\r\n\r\n';
  const complete = Buffer.from(`${header}${content}\r\n--boundary123--\r\n`);
  assert.equal(
    parseMultipartSingleCsvFile(complete, "boundary123").toString(),
    content,
  );
  assert.throws(
    () =>
      parseMultipartSingleCsvFile(
        Buffer.from(`${header}${content}`),
        "boundary123",
      ),
    (err) =>
      err.getStatus() === 400 && err.getResponse().code === "CSV_MALFORMED",
  );
});

const SAMPLE_PRODUCT_1 = "7b56d3de-7cba-4c02-849b-9603f16759fc";
const SAMPLE_PRODUCT_2 = "8b56d3de-7cba-4c02-849b-9603f16759fd";
const SAMPLE_ORDER_ID = "44444444-4444-4444-8444-444444444444";
const SAMPLE_USER_ID = "11111111-1111-4111-8111-111111111111";

test("validator chuẩn hóa order_code và từ chối sản phẩm lặp trong cùng đơn", () => {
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

test("cập nhật đơn hàng giữ nguyên snapshot dòng cũ và lấy snapshot mới cho dòng mới", async () => {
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
        $queryRaw: async () => [{ id: SAMPLE_ORDER_ID }],
        orderItem: {
          deleteMany: async () => ({ count: 1 }),
          createMany: async ({ data }) => {
            savedItems = data;
            return { count: data.length };
          },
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
        order: {
          findUnique: async () => existingOrder,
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
  const oldLine = updated.items.find(
    (i) => i.product_code_snapshot === "nuoc001",
  );
  assert.equal(oldLine.unit_price_vnd_snapshot, "6000");
  assert.equal(oldLine.quantity, 20);
  assert.equal(oldLine.line_total_vnd, "120000");

  const newLine = updated.items.find(
    (i) => i.product_code_snapshot === "banh001",
  );
  assert.equal(newLine.unit_price_vnd_snapshot, "45000");
  assert.equal(newLine.line_total_vnd, "90000");
  assert.equal(updated.order_total_vnd, "210000");
});

test("từ chối tạo đơn mới với sản phẩm ngừng hoạt động và từ chối tăng số lượng dòng ngừng hoạt động", async () => {
  const serviceCreate = new OrdersService({
    $transaction: async (fn) =>
      fn({
        $queryRaw: async () => [{ id: SAMPLE_PRODUCT_1 }],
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
      }),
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
    $transaction: async (fn) =>
      fn({
        $queryRaw: async () => [{ id: SAMPLE_ORDER_ID }],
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
      }),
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

test("projection ẩn hoàn toàn người nhận, địa chỉ và giá đối với nhân viên kho và tài xế", () => {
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

test("CSV parser hỗ trợ UTF-8 BOM, đổi thứ tự cột, xuống dòng trong dấu nháy và giữ đúng dòng vật lý", () => {
  const csvContent =
    "\uFEFFquantity,product_code,delivery_address,recipient_name,order_code\r\n" +
    '10,NUOC001,"10 Lê Lợi,\r\nHà Nội",Khách A,DH001\r\n' +
    '5,banh001,"10 Lê Lợi,\r\nHà Nội",Khách A,dh001\r\n';
  const parsed = decodeAndValidateCsvGroups(Buffer.from(csvContent, "utf8"));
  assert.equal(parsed.validationErrors.length, 0);
  assert.equal(parsed.groups.length, 1);
  assert.equal(parsed.groups[0].order_code, "dh001");
  assert.deepEqual(parsed.groups[0].rows, [2, 4]);
});

test("nhập đơn CSV kiểm tra nguyên tử (không ghi đơn nào nếu có lỗi) và trả tối đa 100 lỗi đầu tiên", async () => {
  let transactionCalled = false;
  const service = new OrdersService({
    product: {
      findMany: async () => [
        {
          id: SAMPLE_PRODUCT_1,
          productCode: "nuoc001",
          name: "Nước suối",
          unit: "chai",
          currentUnitPriceVnd: 6000n,
          unitWeightKg: "0.520",
          active: true,
        },
      ],
    },
    order: {
      findMany: async () => [],
    },
    $transaction: async () => {
      transactionCalled = true;
    },
  });

  const invalidCsv =
    "order_code,recipient_name,delivery_address,product_code,quantity\n" +
    "dh001,Khách A,10 Lê Lợi,nuoc001,10\n" +
    "dh002,Khách B,20 Trần Phú,khong_ton_tai,5\n";

  await assert.rejects(
    () =>
      service.importCsvOrders(SAMPLE_USER_ID, Buffer.from(invalidCsv, "utf8")),
    (err) => {
      const res = err.getResponse();
      return (
        err.getStatus() === 422 &&
        res.code === "CSV_VALIDATION_FAILED" &&
        res.error_count_returned === 1 &&
        res.has_more_errors === false &&
        res.details[0].row === 3 &&
        res.details[0].reason === "PRODUCT_NOT_FOUND"
      );
    },
  );
  assert.equal(transactionCalled, false);
});

test("kiểm tra khả năng đáp ứng ưu tiên SHORTAGE trước UNKNOWN, hỗ trợ cả đơn CANCELLED và không giữ hàng", async () => {
  const service = new OrdersService({
    order: {
      findUnique: async () => ({
        id: SAMPLE_ORDER_ID,
        orderCode: "dh-2026-001",
        status: "CANCELLED",
        items: [
          {
            productId: SAMPLE_PRODUCT_1,
            productCodeSnapshot: "banh001",
            productNameSnapshot: "Bánh quy",
            unitSnapshot: "hop",
            quantity: 5,
          },
          {
            productId: SAMPLE_PRODUCT_2,
            productCodeSnapshot: "nuoc001",
            productNameSnapshot: "Nước suối",
            unitSnapshot: "chai",
            quantity: 20,
          },
        ],
      }),
    },
    warehouse: {
      findMany: async () => [
        {
          id: "22222222-2222-4222-8222-222222222222",
          warehouseCode: "kho-hn",
          name: "Kho Hà Nội",
          active: true,
          inventories: [
            {
              productId: SAMPLE_PRODUCT_2,
              quantity: 12,
            },
          ],
        },
      ],
    },
  });

  const availability = await service.getOrderAvailability(SAMPLE_ORDER_ID);
  assert.equal(availability.reservation_created, false);
  assert.equal(availability.warehouses.length, 1);
  assert.equal(availability.warehouses[0].status, "SHORTAGE");
  assert.equal(availability.warehouses[0].items[0].status, "UNKNOWN");
  assert.equal(availability.warehouses[0].items[0].available_quantity, null);
  assert.equal(availability.warehouses[0].items[0].shortage_quantity, null);
  assert.equal(availability.warehouses[0].items[1].status, "SHORTAGE");
  assert.equal(availability.warehouses[0].items[1].available_quantity, 12);
  assert.equal(availability.warehouses[0].items[1].shortage_quantity, 8);
});

test("PATCH khóa và đọc lại đơn trong transaction, không ghi nếu đơn đã bị hủy", async () => {
  const calls = [];
  const service = new OrdersService({
    $transaction: async (fn) =>
      fn({
        $queryRaw: async () => {
          calls.push("lock");
          return [{ id: SAMPLE_ORDER_ID }];
        },
        order: {
          findUnique: async () => {
            calls.push("find");
            return {
              id: SAMPLE_ORDER_ID,
              orderCode: "dh-cancelled",
              status: "CANCELLED",
              items: [],
            };
          },
          update: async () => {
            calls.push("update");
            throw new Error("Không được ghi đơn đã hủy");
          },
        },
        orderItem: {
          deleteMany: async () => {
            calls.push("delete-items");
          },
        },
      }),
  });

  await assert.rejects(
    () => service.updateOrder(SAMPLE_ORDER_ID, { recipient_name: "Khách mới" }),
    (err) =>
      err.getStatus() === 409 &&
      err.getResponse().code === "ORDER_STATE_CONFLICT",
  );
  assert.deepEqual(calls, ["lock", "find"]);
});

test("confirm và cancel khóa bản ghi trước khi đọc trạng thái và cập nhật", async () => {
  function draftOrder() {
    return {
      id: SAMPLE_ORDER_ID,
      orderCode: "dh-transition",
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
          quantity: 1,
          productCodeSnapshot: "nuoc001",
          productNameSnapshot: "Nước suối",
          unitSnapshot: "chai",
          unitPriceVndSnapshot: 6000n,
          unitWeightKgSnapshot: null,
        },
      ],
    };
  }

  for (const transition of ["confirm", "cancel"]) {
    const calls = [];
    const service = new OrdersService({
      $transaction: async (fn) =>
        fn({
          $queryRaw: async () => {
            calls.push("lock");
            return [{ id: SAMPLE_ORDER_ID }];
          },
          order: {
            findUnique: async () => {
              calls.push("find");
              return draftOrder();
            },
            update: async ({ data }) => {
              calls.push("update");
              return { ...draftOrder(), ...data };
            },
          },
        }),
    });

    if (transition === "confirm") {
      const result = await service.confirmOrder(SAMPLE_ORDER_ID);
      assert.equal(result.status, "CONFIRMED");
    } else {
      const result = await service.cancelOrder(SAMPLE_ORDER_ID);
      assert.equal(result.status, "CANCELLED");
    }
    assert.deepEqual(calls, ["lock", "find", "update"]);
  }
});

test("tạo đơn khóa Product và từ chối nếu Product đã inactive trước lúc ghi", async () => {
  const calls = [];
  const service = new OrdersService({
    $transaction: async (fn) =>
      fn({
        $queryRaw: async () => {
          calls.push("lock-products");
          return [{ id: SAMPLE_PRODUCT_1 }];
        },
        product: {
          findMany: async () => {
            calls.push("read-products");
            return [
              {
                id: SAMPLE_PRODUCT_1,
                productCode: "nuoc001",
                name: "Nước suối",
                unit: "chai",
                currentUnitPriceVnd: 6000n,
                unitWeightKg: null,
                active: false,
              },
            ];
          },
        },
        order: {
          create: async () => {
            calls.push("create-order");
            throw new Error("Không được tạo đơn với Product inactive");
          },
        },
      }),
  });

  await assert.rejects(
    () =>
      service.createOrder(SAMPLE_USER_ID, {
        order_code: "dh-active-race",
        recipient_name: "Khách A",
        delivery_address: "10 Lê Lợi",
        items: [{ product_id: SAMPLE_PRODUCT_1, quantity: 1 }],
      }),
    (err) =>
      err.getStatus() === 422 && err.getResponse().code === "PRODUCT_INACTIVE",
  );
  assert.deepEqual(calls, ["lock-products", "read-products"]);
});

test("CSV tái kiểm tra Product sau khóa và rollback toàn bộ nếu Product vừa inactive", async () => {
  let createCount = 0;
  const activeProduct = {
    id: SAMPLE_PRODUCT_1,
    productCode: "nuoc001",
    name: "Nước suối",
    unit: "chai",
    currentUnitPriceVnd: 6000n,
    unitWeightKg: null,
    active: true,
  };
  const service = new OrdersService({
    product: { findMany: async () => [activeProduct] },
    order: { findMany: async () => [] },
    $transaction: async (fn) =>
      fn({
        $queryRaw: async () => [{ id: SAMPLE_PRODUCT_1 }],
        product: {
          findMany: async () => [{ ...activeProduct, active: false }],
        },
        order: {
          create: async () => {
            createCount += 1;
          },
        },
      }),
  });
  const csv =
    "order_code,recipient_name,delivery_address,product_code,quantity\n" +
    "dh-race,Khách A,10 Lê Lợi,nuoc001,1\n";

  await assert.rejects(
    () => service.importCsvOrders(SAMPLE_USER_ID, Buffer.from(csv)),
    (err) =>
      err.getStatus() === 422 &&
      err.getResponse().code === "CSV_VALIDATION_FAILED" &&
      err.getResponse().details[0].reason === "PRODUCT_INACTIVE",
  );
  assert.equal(createCount, 0);
});

test("CSV 5.000 dòng chỉ khóa và đọc catalog một lần trong transaction", async () => {
  let lockedCatalogCount = 0;
  let transactionCatalogReadCount = 0;
  let createCount = 0;
  let transactionOptions = null;
  const product = {
    id: SAMPLE_PRODUCT_1,
    productCode: "nuoc001",
    name: "Nước suối",
    unit: "chai",
    currentUnitPriceVnd: 6000n,
    unitWeightKg: null,
    active: true,
  };
  const service = new OrdersService({
    product: { findMany: async () => [product] },
    order: { findMany: async () => [] },
    $transaction: async (fn, options) => {
      transactionOptions = options;
      return fn({
        $queryRaw: async () => {
          lockedCatalogCount += 1;
          return [{ id: SAMPLE_PRODUCT_1 }];
        },
        product: {
          findMany: async () => {
            transactionCatalogReadCount += 1;
            return [product];
          },
        },
        order: {
          create: async () => {
            createCount += 1;
          },
        },
      });
    },
  });
  const rows = Array.from(
    { length: 5_000 },
    (_, index) => `dh${index},Khách ${index},Địa chỉ ${index},nuoc001,1`,
  );
  const csv = [
    "order_code,recipient_name,delivery_address,product_code,quantity",
    ...rows,
  ].join("\n");

  const result = await service.importCsvOrders(
    SAMPLE_USER_ID,
    Buffer.from(csv),
  );
  assert.equal(result.created_order_count, 5_000);
  assert.equal(result.created_item_count, 5_000);
  assert.equal(createCount, 5_000);
  assert.equal(lockedCatalogCount, 1);
  assert.equal(transactionCatalogReadCount, 1);
  assert.deepEqual(transactionOptions, { timeout: 30_000 });
});
