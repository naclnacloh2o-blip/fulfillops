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

const {
  validateCreateOrderBody,
  validateListOrdersQuery,
  validateUpdateOrderBody,
} =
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
    recipient_phone: "0900000010",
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
        recipient_phone: "0900000010",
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

test("PATCH đơn hàng bắt buộc lý do hợp lệ, chuẩn hóa khoảng trắng và không nhận thân chỉ có lý do", () => {
  for (const body of [
    { recipient_name: "Khách B" },
    { recipient_name: "Khách B", reason: "   " },
    { recipient_name: "Khách B", reason: "x".repeat(501) },
  ]) {
    assert.throws(
      () => validateUpdateOrderBody(body),
      (error) => {
        assert.equal(error.getStatus(), 422);
        assert.deepEqual(error.getResponse().details, [
          { field: "reason", reason: "invalid_reason" },
        ]);
        return true;
      },
    );
  }

  assert.equal(
    validateUpdateOrderBody({
      recipient_name: "Khách B",
      reason: "  Điều chỉnh tên người nhận  ",
    }).reason,
    "Điều chỉnh tên người nhận",
  );

  assert.throws(
    () => validateUpdateOrderBody({ reason: "Chỉ ghi lý do" }),
    (error) =>
      error.getStatus() === 422 &&
      error.getResponse().code === "VALIDATION_FAILED" &&
      error.getResponse().details.some(
        (detail) => detail.field === "body" && detail.reason === "empty_changes",
      ),
  );
});

test("TC-021: cập nhật đơn hàng giữ nguyên PK order_items.id, giữ snapshot dòng cũ và lấy snapshot mới cho dòng mới", async () => {
  const updatedLines = [];
  let createdLines = [];
  let deleteCalled = false;
  const auditEntries = [];
  const existingOrder = {
    id: SAMPLE_ORDER_ID,
    orderCode: "dh-2026-001",
    recipientName: "Khách A",
    deliveryAddress: "10 Lê Lợi",
    status: "DRAFT",
    createdById: SAMPLE_USER_ID,
    confirmedAt: null,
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
    $transaction: async (fn) =>
      fn({
        $queryRaw: async () => [{ id: SAMPLE_ORDER_ID }],
        orderItem: {
          deleteMany: async () => {
            deleteCalled = true;
            return { count: 0 };
          },
          update: async ({ where, data }) => {
            updatedLines.push({ id: where.id, quantity: data.quantity });
            return { ...existingOrder.items[0], quantity: data.quantity };
          },
          createMany: async ({ data }) => {
            createdLines = data;
            return { count: data.length };
          },
        },
        auditLog: {
          create: async ({ data }) => {
            auditEntries.push(data);
            return data;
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
            items: [
              {
                ...existingOrder.items[0],
                quantity: updatedLines[0].quantity,
              },
              ...createdLines.map((it, idx) => ({
                id: `item-new-${idx}`,
                ...it,
              })),
            ],
          }),
        },
      }),
  });

  const updated = await service.updateOrder(
    SAMPLE_ORDER_ID,
    {
      reason: "Điều chỉnh các dòng hàng",
      items: [
        { product_id: SAMPLE_PRODUCT_1, quantity: 20 },
        { product_id: SAMPLE_PRODUCT_2, quantity: 2 },
      ],
    },
    SAMPLE_USER_ID,
  );

  assert.equal(deleteCalled, false);
  assert.deepEqual(updatedLines, [
    { id: "55555555-5555-4555-8555-555555555555", quantity: 20 },
  ]);
  assert.equal(updated.status, "DRAFT");
  const oldLine = updated.items.find(
    (i) => i.product_code_snapshot === "nuoc001",
  );
  assert.equal(oldLine.id, "55555555-5555-4555-8555-555555555555");
  assert.equal(oldLine.unit_price_vnd_snapshot, "6000");
  assert.equal(oldLine.quantity, 20);
  assert.equal(oldLine.line_total_vnd, "120000");

  const newLine = updated.items.find(
    (i) => i.product_code_snapshot === "banh001",
  );
  assert.equal(newLine.unit_price_vnd_snapshot, "45000");
  assert.equal(newLine.line_total_vnd, "90000");
  assert.equal(updated.order_total_vnd, "210000");
  assert.equal(auditEntries.length, 1);
  assert.equal(auditEntries[0].action, "ORDER_UPDATED");
  assert.equal(auditEntries[0].actorId, SAMPLE_USER_ID);
  assert.equal(auditEntries[0].reason, "Điều chỉnh các dòng hàng");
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
        recipient_phone: "0900000010",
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
        status: "DRAFT",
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
            status: "DRAFT",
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
        reason: "Thử tăng sản phẩm ngừng hoạt động",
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

test("Sprint 1 TC-035: tổng tiền list luôn là chuỗi thập phân, không dùng ký hiệu mũ", () => {
  const summary = {
    id: SAMPLE_ORDER_ID,
    orderCode: "dh-large-total",
    recipientName: "Khách A",
    deliveryAddress: "10 Lê Lợi",
    status: "DRAFT",
    source: "MANUAL",
    importBatchId: null,
    itemTypeCount: 1,
    orderTotalVnd: {
      toString: () => "1e+21",
      toFixed: (digits) => {
        assert.equal(digits, 0);
        return "1000000000000000000000";
      },
    },
    version: 1,
    createdById: SAMPLE_USER_ID,
    updatedById: SAMPLE_USER_ID,
    confirmedById: null,
    cancelledById: null,
    cancelReason: null,
    confirmedAt: null,
    cancelledAt: null,
    createdAt: new Date("2026-11-30T01:00:00.000Z"),
    updatedAt: new Date("2026-11-30T01:00:00.000Z"),
  };

  const result = projectOrderListItem(summary, "COORDINATOR");
  assert.equal(result.order_total_vnd, "1000000000000000000000");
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

test("UC-12 CSV hỗ trợ cột số điện thoại và giữ tương thích mẫu Sprint 2", () => {
  const sixColumns = [
    "order_code,recipient_name,recipient_phone,delivery_address,product_code,quantity",
    "dh-phone,Khách A,0901234567,10 Lê Lợi,nuoc001,1",
    "dh-phone,Khách A,0901234567,10 Lê Lợi,banh001,2",
  ].join("\n");
  const parsed = decodeAndValidateCsvGroups(Buffer.from(sixColumns));
  assert.equal(parsed.validationErrors.length, 0);
  assert.equal(parsed.groups[0].recipient_phone, "0901234567");

  const legacy = decodeAndValidateCsvGroups(Buffer.from(
    "order_code,recipient_name,delivery_address,product_code,quantity\n" +
    "dh-legacy,Khách cũ,Địa chỉ cũ,nuoc001,1",
  ));
  assert.equal(legacy.groups[0].recipient_phone, null);

  const mismatch = decodeAndValidateCsvGroups(Buffer.from(
    "order_code,recipient_name,recipient_phone,delivery_address,product_code,quantity\n" +
    "dh-mismatch,Khách A,0901234567,Địa chỉ,nuoc001,1\n" +
    "dh-mismatch,Khách A,0912345678,Địa chỉ,banh001,1",
  ));
  assert.equal(mismatch.validationErrors.filter((item) => item.reason === "ORDER_RECIPIENT_PHONE_MISMATCH").length, 2);

  const missing = decodeAndValidateCsvGroups(Buffer.from(
    "order_code,recipient_name,recipient_phone,delivery_address,product_code,quantity\n" +
    "dh-missing,Khách A,,Địa chỉ,nuoc001,1",
  ));
  assert.equal(missing.validationErrors[0].reason, "INVALID_RECIPIENT_PHONE");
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
    () => service.updateOrder(SAMPLE_ORDER_ID, {
      recipient_name: "Khách mới",
      reason: "Thử sửa đơn đã hủy",
    }),
    (err) =>
      err.getStatus() === 409 &&
      err.getResponse().code === "ORDER_STATE_CONFLICT",
  );
  assert.deepEqual(calls, ["lock", "find"]);
});

test("confirm và cancel khóa bản ghi trước khi đọc trạng thái", async () => {
  for (const transition of ["confirm", "cancel"]) {
    const calls = [];
    const service = new OrdersService({
      $transaction: async (fn) => fn({
        $queryRaw: async () => { calls.push("lock"); },
        order: { findUnique: async () => { calls.push("find"); return null; } },
      }),
    });
    const request = transition === "confirm"
      ? service.confirmOrder(SAMPLE_ORDER_ID, SAMPLE_USER_ID, { warehouse_id: SAMPLE_PRODUCT_1 })
      : service.cancelOrder(SAMPLE_ORDER_ID, SAMPLE_USER_ID, { reason: "Khách đổi ý" });
    await assert.rejects(request, (error) => error.getResponse().code === "ORDER_NOT_FOUND");
    assert.deepEqual(calls, ["lock", "find"]);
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
        recipient_phone: "0900000010",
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
          createMany: async ({ data }) => {
            createCount += data.length;
          },
        },
        orderItem: { createMany: async () => ({ count: 5_000 }) },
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
          createMany: async ({ data }) => {
            createCount += data.length;
          },
        },
        orderItem: { createMany: async () => ({ count: 5_000 }) },
        auditLog: { create: async () => ({}) },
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
  assert.match(
    result.import_batch_id,
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
  );
  assert.equal(createCount, 5_000);
  assert.equal(lockedCatalogCount, 1);
  assert.equal(transactionCatalogReadCount, 1);
  assert.deepEqual(transactionOptions, { timeout: 30_000 });
});

test("TC-020: suggestCode lấy số thứ tự lớn nhất theo số học, không kẹt khi vượt 999 -> 1000", async () => {
  const now = new Date();
  const vnTime = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const yyyy = vnTime.getUTCFullYear().toString();
  const mm = String(vnTime.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(vnTime.getUTCDate()).padStart(2, "0");
  const prefix = `dh-${yyyy}${mm}${dd}-`;

  const service = new OrdersService({
    order: {
      findMany: async () => [
        { orderCode: `${prefix}009` },
        { orderCode: `${prefix}999` },
        { orderCode: `${prefix}1000` },
      ],
    },
  });

  const suggestion = await service.suggestCode();
  assert.equal(suggestion.order_code, `${prefix}1001`);
});

test("TC-024: cancelOrder lưu cancelledById, cancelReason và ghi AuditLog", async () => {
  let savedUpdateData = null;
  let savedAudit = null;
  const draft = {
    id: SAMPLE_ORDER_ID,
    orderCode: "dh-cancel-audit",
    recipientName: "Khách A",
    deliveryAddress: "10 Lê Lợi",
    status: "CONFIRMED",
    createdById: SAMPLE_USER_ID,
    confirmedAt: new Date("2026-10-31T04:05:00.000Z"),
    cancelledAt: null,
    createdAt: new Date("2026-10-31T04:00:00.000Z"),
    updatedAt: new Date("2026-10-31T04:05:00.000Z"),
    items: [
      {
        id: "item-1",
        orderId: SAMPLE_ORDER_ID,
        productId: SAMPLE_PRODUCT_1,
        quantity: 2,
        productCodeSnapshot: "nuoc001",
        productNameSnapshot: "Nước suối",
        unitSnapshot: "chai",
        unitPriceVndSnapshot: 6000n,
        unitWeightKgSnapshot: null,
      },
    ],
  };

  const service = new OrdersService({
    $transaction: async (fn) =>
      fn({
        $queryRaw: async () => [{ id: SAMPLE_ORDER_ID }],
        order: {
          findUnique: async () => draft,
          update: async ({ data }) => {
            savedUpdateData = data;
            return { ...draft, ...data };
          },
        },
        auditLog: {
          create: async ({ data }) => {
            savedAudit = data;
            return data;
          },
        },
      }),
  });

  const cancelled = await service.cancelOrder(SAMPLE_ORDER_ID, SAMPLE_USER_ID, {
    reason: "Khách đổi địa chỉ giao",
  });
  assert.equal(cancelled.status, "CANCELLED");
  assert.equal(savedUpdateData.cancelledById, SAMPLE_USER_ID);
  assert.equal(savedUpdateData.cancelReason, "Khách đổi địa chỉ giao");
  assert.equal(savedAudit.action, "ORDER_CANCELLED");
  assert.equal(savedAudit.actorId, SAMPLE_USER_ID);
  assert.equal(savedAudit.reason, "Khách đổi địa chỉ giao");
});

test("Sprint 1 TC-035: batch filter, order version và audit history có contract truy vết", async () => {
  const batchId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  assert.deepEqual(
    validateListOrdersQuery({ import_batch_id: batchId, page: "2" }),
    { page: 2, page_size: 20, import_batch_id: batchId },
  );
  assert.equal(
    validateUpdateOrderBody({
      expected_version: 7,
      recipient_name: " Khách B ",
      reason: "Cập nhật người nhận",
    })
      .expected_version,
    7,
  );

  let findArgs;
  const order = {
    id: SAMPLE_ORDER_ID,
    orderCode: "dh-batch",
    recipientName: "Khách A",
    deliveryAddress: "10 Lê Lợi",
    status: "DRAFT",
    source: "CSV_IMPORT",
    importBatchId: batchId,
    itemTypeCount: 2,
    orderTotalVnd: { toString: () => "15000" },
    version: 3,
    createdById: SAMPLE_USER_ID,
    updatedById: SAMPLE_USER_ID,
    confirmedById: null,
    cancelledById: null,
    cancelReason: null,
    confirmedAt: null,
    cancelledAt: null,
    createdAt: new Date("2026-11-30T01:00:00.000Z"),
    updatedAt: new Date("2026-11-30T01:00:00.000Z"),
  };
  let auditIsolation;
  const auditTx = {
    order: {
      findUnique: async () => ({ ...order, items: [] }),
    },
    auditLog: {
      count: async () => 2,
      findMany: async () => [
        {
          id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
          action: "CSV_IMPORT_COMPLETED",
          actorId: SAMPLE_USER_ID,
          beforeState: null,
          afterState: { created_order_count: 2 },
          reason: null,
          createdAt: new Date("2026-11-30T01:00:00.000Z"),
        },
      ],
    },
  };
  const service = new OrdersService({
    order: {
      count: async () => 1,
      findMany: async (args) => {
        findArgs = args;
        return [order];
      },
    },
    $transaction: async (fn, options) => {
      auditIsolation = options;
      return fn(auditTx);
    },
  });

  const listed = await service.listOrders("COORDINATOR", {
    import_batch_id: batchId,
  });
  assert.equal(findArgs.where.importBatchId, batchId);
  assert.ok(findArgs.select);
  assert.equal("include" in findArgs, false);
  assert.equal(listed.items[0].import_batch_id, batchId);
  assert.equal(listed.items[0].version, 3);

  await assert.rejects(
    () => service.listOrders("DRIVER", { import_batch_id: batchId }),
    (error) => error.getStatus() === 403 && error.getResponse().code === "FORBIDDEN",
  );

  const history = await service.getOrderAudit(SAMPLE_ORDER_ID, {
    page: "1",
    page_size: "20",
  });
  assert.equal(history.pagination.total_items, 2);
  assert.equal(history.items[0].action, "CSV_IMPORT_COMPLETED");
  assert.deepEqual(auditIsolation, { isolationLevel: "RepeatableRead" });
});

test("Sprint 1 TC-035: PATCH từ chối expected_version cũ và audit ghi đủ trường thay đổi", async () => {
  const existing = {
    id: SAMPLE_ORDER_ID,
    orderCode: "dh-version",
    recipientName: "Khách A",
    deliveryAddress: "Địa chỉ cũ",
    status: "DRAFT",
    version: 4,
    createdById: SAMPLE_USER_ID,
    confirmedAt: null,
    cancelledAt: null,
    createdAt: new Date("2026-11-30T01:00:00.000Z"),
    updatedAt: new Date("2026-11-30T01:00:00.000Z"),
    items: [],
  };
  const service = new OrdersService({
    $transaction: async (fn) =>
      fn({
        $queryRaw: async () => [{ id: SAMPLE_ORDER_ID }],
        order: { findUnique: async () => existing },
        auditLog: { create: async () => assert.fail("stale update must not audit") },
      }),
  });
  await assert.rejects(
    () =>
      service.updateOrder(SAMPLE_ORDER_ID, {
        expected_version: 3,
        delivery_address: "Địa chỉ mới",
        reason: "Cập nhật địa chỉ giao",
      }),
    (error) =>
      error.getStatus() === 409 &&
      error.getResponse().code === "CONCURRENT_UPDATE",
  );
});

test("TC-028: CSV giới hạn 100 lỗi validation và 100 lỗi mã đơn trùng", async () => {
  const header =
    "order_code,recipient_name,delivery_address,product_code,quantity\n";
  const invalidRows = Array.from(
    { length: 101 },
    (_, index) => `dh-invalid-${index},Khách,Địa chỉ,missing-${index},1`,
  ).join("\n");
  const validationService = new OrdersService({
    product: { findMany: async () => [] },
    order: { findMany: async () => [] },
  });
  await assert.rejects(
    () => validationService.importCsvOrders(SAMPLE_USER_ID, Buffer.from(header + invalidRows)),
    (error) => {
      const response = error.getResponse();
      return (
        error.getStatus() === 422 &&
        response.details.length === 100 &&
        response.error_count_total === 101 &&
        response.error_count_returned === 100 &&
        response.has_more_errors === true
      );
    },
  );

  const product = {
    id: SAMPLE_PRODUCT_1,
    productCode: "nuoc001",
    name: "Nước suối",
    unit: "chai",
    currentUnitPriceVnd: 6000n,
    unitWeightKg: null,
    active: true,
  };
  const duplicateRows = Array.from(
    { length: 101 },
    (_, index) => `dh-duplicate-${index},Khách,Địa chỉ,nuoc001,1`,
  ).join("\n");
  const duplicateService = new OrdersService({
    product: { findMany: async () => [product] },
    order: {
      findMany: async () =>
        Array.from({ length: 101 }, (_, index) => ({
          orderCode: `dh-duplicate-${index}`,
        })),
    },
  });
  await assert.rejects(
    () => duplicateService.importCsvOrders(SAMPLE_USER_ID, Buffer.from(header + duplicateRows)),
    (error) => {
      const response = error.getResponse();
      return (
        error.getStatus() === 409 &&
        response.details.length === 100 &&
        response.error_count_total === 101 &&
        response.error_count_returned === 100 &&
        response.has_more_errors === true
      );
    },
  );
});

test("TC-028: CSV sai độ rộng trả dòng vật lý gây lỗi", () => {
  const csv = Buffer.from(
    "order_code,recipient_name,delivery_address,product_code,quantity\n" +
      "dh-ok,Khách,Địa chỉ,nuoc001,1\n" +
      "dh-bad,Khách,Địa chỉ,nuoc001\n",
  );
  assert.throws(
    () => decodeAndValidateCsvGroups(csv),
    (error) =>
      error.getStatus() === 400 &&
      error.getResponse().code === "CSV_MALFORMED" &&
      error.getResponse().details[0].row === 3,
  );
});

test("TC-028: CSV invalid quote reports the physical start of the failing record", () => {
  const header = "order_code,recipient_name,delivery_address,product_code,quantity\n";
  for (const record of ['dh-bad,Khách,"không đóng\n', 'dh-bad,Khách,"đã đóng"x,nuoc001,1\n']) {
    assert.throws(
      () => decodeAndValidateCsvGroups(Buffer.from(header + 'dh-ok,Khách,"dòng 1\ndòng 2",nuoc001,1\n' + record)),
      (error) => error.getStatus() === 400 && error.getResponse().details[0].row === 4,
    );
  }
});

test("TC-028: after a CSV write conflict, the duplicate's actual row is reported", async () => {
  const header = "order_code,recipient_name,delivery_address,product_code,quantity\n";
  const product = { productCode: "nuoc001", active: true };
  let reads = 0;
  const service = new OrdersService({
    product: { findMany: async () => [product] },
    order: { findMany: async () => ++reads === 1 ? [] : [{ orderCode: "dh-duplicate" }] },
    $transaction: async () => { throw Object.assign(new Error("unique"), { code: "P2002" }); },
  });
  await assert.rejects(
    () => service.importCsvOrders(
      SAMPLE_USER_ID,
      Buffer.from(header + 'dh-distinct,Khách,"dòng 1\ndòng 2",nuoc001,1\ndh-duplicate,Khách,Địa chỉ,nuoc001,1\n'),
    ),
    (error) => error.getStatus() === 409 &&
      error.getResponse().error_count_total === 1 &&
      error.getResponse().details[0].row === 4,
  );
  assert.equal(reads, 2);
});

test("UC-16: confirmOrder từ chối đơn khác DRAFT hoặc đơn không có mặt hàng", async () => {
  for (const [status, items, expectedStatus, expectedCode] of [
    ["CONFIRMED", [{ id: "item-1", productId: SAMPLE_PRODUCT_1, quantity: 1 }], 409, "ORDER_STATE_CONFLICT"],
    ["DRAFT", [], 422, "ORDER_NOT_CONFIRMABLE"],
  ]) {
    const service = new OrdersService({
      $transaction: async (fn) =>
        fn({
          $queryRaw: async () => [{ id: SAMPLE_ORDER_ID }],
          order: {
            findUnique: async () => ({
              id: SAMPLE_ORDER_ID,
              orderCode: "dh-confirm-guard",
              status,
              createdAt: new Date("2026-12-12T00:00:00Z"),
              items,
            }),
          },
        }),
    });
    await assert.rejects(
      () =>
        service.confirmOrder(SAMPLE_ORDER_ID, SAMPLE_USER_ID, {
          warehouse_id: SAMPLE_PRODUCT_1,
        }),
      (error) =>
        error.getStatus() === expectedStatus &&
        error.getResponse().code === expectedCode,
    );
  }
});

test("UC-16: reallocateOrder yêu cầu lý do hợp lệ trước khi mở giao dịch đổi kho", async () => {
  let txCalled = false;
  const service = new OrdersService({
    $transaction: async () => {
      txCalled = true;
    },
  });
  await assert.rejects(
    () =>
      service.reallocateOrder(SAMPLE_ORDER_ID, SAMPLE_USER_ID, {
        allocation_id: SAMPLE_PRODUCT_1,
        warehouse_id: SAMPLE_PRODUCT_2,
        reason: "   ",
      }),
    (error) =>
      error.getStatus() === 422 && error.getResponse().code === "REASON_REQUIRED",
  );
  assert.equal(txCalled, false);
});
