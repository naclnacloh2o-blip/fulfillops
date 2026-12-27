import { fulfillmentStatus, outcomeSelect } from "./fulfillment-status";
import { Injectable } from "@nestjs/common";
import type { Prisma } from "../../generated/prisma/client";
import { reserveOrderAllocation } from "../fulfillment/reserve-order-allocation";
import { DatabaseService } from "../../database/database.service";
import { apiError } from "../auth/api-error";
import { UserRole } from "../auth/auth.types";
import { importCsvOrderBatch } from "./csv-order-import";
import {
  releaseOrderFulfillmentForCancellation,
} from "../fulfillment/fulfillment-order-hooks";
import { computeTotalVndString, isUniqueConstraintError, snapshotOrderItem, writeAuditLog } from "./order-write";
import { canEditContact, projectOrderDetail, projectOrderListItem } from "./orders.projection";
import {
  AvailabilityStatus,
  CsvImportSuccessResponse,
  OrderAvailabilityItemResponse,
  OrderAvailabilityResponse,
  OrderAvailabilityWarehouseResponse,
  OrderDetailResponse,
  OrderListItemResponse,
  OrderAuditItemResponse,
  OrderRecord,
  OrderSummaryRecord,
  PaginatedResponse,
  ProductUnit,
} from "./orders.types";
import {
  assertUuid,
  validateCreateOrderBody,
  validateAuditQuery,
  validateListOrdersQuery,
  validateUpdateOrderBody,
} from "./orders.validation";

function staffAllocationScope(actorId: string): Prisma.AllocationWhereInput {
  return {
    status: { not: "CANCELLED" },
    task: { assigneeId: actorId },
    warehouse: { staffMembers: { some: { id: actorId, active: true, role: "WAREHOUSE_STAFF" } } },
  };
}

function readAllocationCommand(raw: unknown, replacing: boolean) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw apiError(422, "WAREHOUSE_REQUIRED", "Chọn một kho để giữ đủ hàng.");
  }
  const body = raw as Record<string, unknown>;
  const allowed = replacing ? ["warehouse_id", "allocation_id", "reason"] : ["warehouse_id"];
  if (Object.keys(body).some((key) => !allowed.includes(key))) {
    throw apiError(422, "VALIDATION_FAILED", "Yêu cầu phân bổ có trường không hợp lệ.");
  }
  if (typeof body.warehouse_id !== "string") {
    throw apiError(422, "WAREHOUSE_REQUIRED", "Chọn một kho để giữ đủ hàng.");
  }
  return { body, warehouseId: assertUuid(body.warehouse_id) };
}

function parseOptionalCancelReason(rawBody: unknown): string | null {
  if (rawBody === undefined || rawBody === null) return null;
  if (typeof rawBody !== "object" || Array.isArray(rawBody)) {
    throw apiError(422, "VALIDATION_FAILED", "Dữ liệu hủy đơn không hợp lệ.", [
      { field: "body", reason: "must_be_object" },
    ]);
  }
  const record = rawBody as Record<string, unknown>;
  const unknownField = Object.keys(record).find((key) => key !== "reason");
  if (unknownField) {
    throw apiError(422, "VALIDATION_FAILED", "Dữ liệu hủy đơn không hợp lệ.", [
      { field: unknownField, reason: "unknown_field" },
    ]);
  }
  if (record.reason === undefined || record.reason === null) return null;
  if (typeof record.reason !== "string") {
    throw apiError(422, "VALIDATION_FAILED", "Lý do hủy đơn không hợp lệ.", [
      { field: "reason", reason: "invalid_reason" },
    ]);
  }
  const trimmed = record.reason.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.length > 500) {
    throw apiError(
      422,
      "VALIDATION_FAILED",
      "Lý do hủy đơn không được vượt quá 500 ký tự.",
      [{ field: "reason", reason: "invalid_reason" }],
    );
  }
  return trimmed;
}

const ORDER_INCLUDE_SORTED_ITEMS = {
  items: {
    orderBy: [{ productCodeSnapshot: "asc" as const }, { id: "asc" as const }],
  },
};

// QD-01: a draft or a refusal does not count as a successful handover.
const ORDER_CONTACT_DETAIL = {
  ...ORDER_INCLUDE_SORTED_ITEMS,
  _count: {
    select: {
      allocations: { where: { shipments: { some: { handedOverAt: { not: null } } } } },
    },
  },
} satisfies Prisma.OrderInclude;

const ORDER_LIST_SELECT = {
  id: true,
  orderCode: true,
  recipientName: true,
  deliveryAddress: true,
  recipientPhone: true,
  expectedDeliveryAt: true,
  status: true,
  source: true,
  importBatchId: true,
  itemTypeCount: true,
  orderTotalVnd: true,
  version: true,
  createdById: true,
  updatedById: true,
  confirmedById: true,
  cancelledById: true,
  cancelReason: true,
  confirmedAt: true,
  cancelledAt: true,
  createdAt: true,
  updatedAt: true,
};

@Injectable()
export class OrdersService {
  constructor(private readonly database: DatabaseService) {}

  // 1. GET /api/orders/suggest-code
  async suggestCode(): Promise<{ order_code: string }> {
    const now = new Date();
    const vnTime = new Date(now.getTime() + 7 * 60 * 60 * 1000);
    const yyyy = vnTime.getUTCFullYear().toString();
    const mm = String(vnTime.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(vnTime.getUTCDate()).padStart(2, "0");
    const prefix = `dh-${yyyy}${mm}${dd}-`;

    const existingCodes = await this.database.order.findMany({
      where: { orderCode: { startsWith: prefix } },
      select: { orderCode: true },
    });

    let maxSeq = 0;
    for (const row of existingCodes) {
      const suffix = row.orderCode.slice(prefix.length);
      if (/^[0-9]+$/.test(suffix)) {
        const parsed = Number(suffix);
        if (Number.isSafeInteger(parsed) && parsed > maxSeq) {
          maxSeq = parsed;
        }
      }
    }

    const padded = String(maxSeq + 1).padStart(3, "0");
    return { order_code: `${prefix}${padded}` };
  }

  // 2. POST /api/orders
  async createOrder(
    userId: string,
    rawBody: unknown,
  ): Promise<OrderDetailResponse> {
    const input = validateCreateOrderBody(rawBody);
    const productIds = input.items.map((item) => item.product_id);

    try {
      const created = await this.database.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "products" WHERE id = ANY(${productIds}::uuid[]) ORDER BY id FOR SHARE`;
        const products = await tx.product.findMany({
          where: { id: { in: productIds } },
        });
        const productMap = new Map(
          products.map((product) => [product.id.toLowerCase(), product]),
        );

        for (const item of input.items) {
          const product = productMap.get(item.product_id);
          if (!product) {
            throw apiError(
              404,
              "PRODUCT_NOT_FOUND",
              "Sản phẩm trong đơn hàng không tồn tại.",
              [{ field: "items", reason: "PRODUCT_NOT_FOUND" }],
            );
          }
          if (!product.active) {
            throw apiError(
              422,
              "PRODUCT_INACTIVE",
              "Không được thêm sản phẩm ngừng hoạt động vào đơn hàng mới.",
              [{ field: "items", reason: "PRODUCT_INACTIVE" }],
            );
          }
        }

        const existingOrder = await tx.order.findUnique({
          where: { orderCode: input.order_code },
          select: { id: true },
        });
        if (existingOrder) {
          throw apiError(409, "ORDER_CODE_DUPLICATE", "Mã đơn đã tồn tại.", [
            { field: "order_code", reason: "duplicate" },
          ]);
        }

        const createItemsData = input.items.map((item) => {
          const product = productMap.get(item.product_id)!;
          return snapshotOrderItem({
            ...product,
            currentUnitPriceVnd: item.unit_price_vnd ?? product.currentUnitPriceVnd,
          }, item.quantity);
        });
        const orderTotalVnd = computeTotalVndString(createItemsData);

        const createdOrder = await tx.order.create({
          data: {
            orderCode: input.order_code,
            recipientName: input.recipient_name,
            deliveryAddress: input.delivery_address,
            recipientPhone: input.recipient_phone ?? null,
            expectedDeliveryAt: input.expected_delivery_at ?? null,
            status: "DRAFT",
            source: "MANUAL",
            itemTypeCount: createItemsData.length,
            orderTotalVnd,
            createdById: userId,
            updatedById: userId,
            items: {
              create: createItemsData,
            },
          },
          include: ORDER_INCLUDE_SORTED_ITEMS,
        });

        await writeAuditLog(tx, {
          actorId: userId,
          action: "ORDER_CREATED",
          entityType: "ORDER",
          entityId: createdOrder.id,
          afterState: {
            order_code: createdOrder.orderCode,
            status: createdOrder.status,
            source: "MANUAL",
            recipient_phone: createdOrder.recipientPhone,
            expected_delivery_at: createdOrder.expectedDeliveryAt?.toISOString() ?? null,
            item_type_count: createItemsData.length,
            order_total_vnd: orderTotalVnd,
          },
        });

        return createdOrder;
      });

      return projectOrderDetail(
        created as unknown as OrderRecord,
        "COORDINATOR",
      );
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw apiError(409, "ORDER_CODE_DUPLICATE", "Mã đơn đã tồn tại.", [
          { field: "order_code", reason: "duplicate" },
        ]);
      }
      throw error;
    }
  }

  // 3. GET /api/orders
  async listOrders(
    role: UserRole,
    rawQuery: Record<string, unknown>,
    actorId?: string,
  ): Promise<PaginatedResponse<OrderListItemResponse>> {
    const query = validateListOrdersQuery(rawQuery);
    if ((query.import_batch_id || query.fulfillment_status || query.expected_delivery_at) && role !== "COORDINATOR") {
      throw apiError(
        403,
        "FORBIDDEN",
        "Chỉ điều phối viên được lọc theo lô nhập, kết quả hoặc hạn giao.",
      );
    }
    if (role === "WAREHOUSE_STAFF" && !actorId) {
      throw apiError(403, "FORBIDDEN", "Không xác định được nhân viên kho.");
    }
    const where: Prisma.OrderWhereInput = {
      ...(role === "WAREHOUSE_STAFF" ? { allocations: { some: staffAllocationScope(actorId!) } } : {}),
      ...(query.status !== undefined ? { status: query.status } : {}),
      ...(query.q !== undefined
        ? role === "COORDINATOR"
          ? {
              OR: [
                {
                  orderCode: {
                    contains: query.q.toLowerCase(),
                    mode: "insensitive" as const,
                  },
                },
                {
                  recipientName: {
                    contains: query.q,
                    mode: "insensitive" as const,
                  },
                },
              ],
            }
          : {
              orderCode: {
                contains: query.q.toLowerCase(),
                mode: "insensitive" as const,
              },
            }
        : {}),
      ...(query.import_batch_id !== undefined
        ? { importBatchId: query.import_batch_id }
        : {}),
    };

    if (query.expected_delivery_at) {
      where.expectedDeliveryAt = {
        gte: query.expected_delivery_at,
        lt: new Date(query.expected_delivery_at.getTime() + 86_400_000),
      };
    }
    const skip = (query.page - 1) * query.page_size;
    if (query.fulfillment_status) {
      // Compute the same outcome as progress before paging. Bound memory for large imports.
      let total = 0;
      const items: OrderListItemResponse[] = [];
      let offset = 0;
      for (;;) {
        const batch = await this.database.order.findMany({
          where, orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          skip: offset, take: 250, select: { ...ORDER_LIST_SELECT, ...outcomeSelect },
        });
        for (const row of batch) {
          if (fulfillmentStatus(row) !== query.fulfillment_status) continue;
          if (total >= skip && items.length < query.page_size) {
            items.push(projectOrderListItem(row, role));
          }
          total++;
        }
        if (batch.length < 250) break;
        offset += batch.length;
      }
      return { items, pagination: { page: query.page, page_size: query.page_size,
        total_items: total, total_pages: Math.ceil(total / query.page_size) } };
    }
    const [totalItems, orders] = await Promise.all([
      this.database.order.count({ where }),
      this.database.order.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        skip,
        take: query.page_size,
        select: ORDER_LIST_SELECT,
      }),
    ]);

    const items = (orders as unknown as OrderSummaryRecord[]).map((order) =>
      projectOrderListItem(order, role),
    );
    const totalPages =
      totalItems === 0 ? 0 : Math.ceil(totalItems / query.page_size);

    return {
      items,
      pagination: {
        page: query.page,
        page_size: query.page_size,
        total_items: totalItems,
        total_pages: totalPages,
      },
    };
  }

  async getOrderAudit(
    rawId: string,
    rawQuery: Record<string, unknown>,
  ): Promise<PaginatedResponse<OrderAuditItemResponse>> {
    const id = assertUuid(rawId);
    const query = validateAuditQuery(rawQuery);
    const skip = (query.page - 1) * query.page_size;
    const [totalItems, auditRows] = await this.database.$transaction(
      async (tx) => {
        const order = await tx.order.findUnique({
          where: { id },
          select: { id: true, importBatchId: true },
        });
        if (!order) {
          throw apiError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn hàng.");
        }

        const allocationDelegate = (
          tx as unknown as { allocation?: typeof tx.allocation }
        ).allocation;
        const allocationIds = allocationDelegate
          ? await allocationDelegate.findMany({
              where: { orderId: id },
              select: {
                id: true,
                shipments: { select: { id: true } },
                deliveryAttempts: { select: { id: true } },
              },
            })
          : [];
        const shipmentIds = allocationIds.flatMap((allocation) => allocation.shipments.map((shipment) => shipment.id));
        const attemptIds = allocationIds.flatMap((allocation) => allocation.deliveryAttempts.map((attempt) => attempt.id));

        const where = {
          OR: [
            { entityType: "ORDER", entityId: id },
            ...(allocationIds.length > 0
              ? [
                  {
                    entityType: "ALLOCATION",
                    entityId: { in: allocationIds.map((row) => row.id) },
                  },
                ]
              : []),
            ...(shipmentIds.length > 0 ? [{ entityType: "CARRIER_SHIPMENT", entityId: { in: shipmentIds } }] : []),
            ...(attemptIds.length > 0 ? [{ entityType: "DELIVERY_ATTEMPT", entityId: { in: attemptIds } }] : []),
            ...(order.importBatchId
              ? [
                  {
                    entityType: "IMPORT_BATCH",
                    entityId: order.importBatchId,
                  },
                ]
              : []),
          ],
        };
        return Promise.all([
          tx.auditLog.count({ where }),
          tx.auditLog.findMany({
            where,
            select: {
              id: true,
              action: true,
              actorId: true,
              beforeState: true,
              afterState: true,
              reason: true,
              createdAt: true,
            },
            orderBy: [{ createdAt: "desc" }, { id: "asc" }],
            skip,
            take: query.page_size,
          }),
        ]);
      },
      { isolationLevel: "RepeatableRead" },
    );

    return {
      items: auditRows.map((row) => ({
        id: row.id,
        action: row.action,
        actor_id: row.actorId,
        before_state: row.beforeState,
        after_state: row.afterState,
        reason: row.reason,
        created_at: row.createdAt.toISOString(),
      })),
      pagination: {
        page: query.page,
        page_size: query.page_size,
        total_items: totalItems,
        total_pages:
          totalItems === 0 ? 0 : Math.ceil(totalItems / query.page_size),
      },
    };
  }

  // 4. GET /api/orders/:id
  async getOrderById(
    role: UserRole,
    rawId: string,
    actorId?: string,
  ): Promise<OrderDetailResponse> {
    const id = assertUuid(rawId);
    if (role === "WAREHOUSE_STAFF") {
      if (!actorId) throw apiError(403, "FORBIDDEN", "Không xác định được nhân viên kho.");
      const order = await this.database.order.findFirst({
        where: { id, allocations: { some: staffAllocationScope(actorId) } },
        select: {
          id: true, orderCode: true, status: true,
          items: {
            ...ORDER_INCLUDE_SORTED_ITEMS.items,
            select: {
              productCodeSnapshot: true, productNameSnapshot: true, unitSnapshot: true,
              allocationItems: {
                where: { allocation: staffAllocationScope(actorId) },
                select: { quantity: true },
              },
            },
          },
        },
      });
      if (!order) {
        throw apiError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn hàng.");
      }
      const items = order.items.filter((item) => item.allocationItems.length > 0).map((item) => ({
        product_code_snapshot: item.productCodeSnapshot,
        product_name_snapshot: item.productNameSnapshot,
        unit_snapshot: item.unitSnapshot,
        quantity: item.allocationItems.reduce((total, line) => total + line.quantity, 0),
      }));
      return { id: order.id, order_code: order.orderCode, status: order.status, item_type_count: items.length, items };
    }
    const order = await this.database.order.findUnique({
      where: { id },
      include: ORDER_CONTACT_DETAIL,
    });

    if (!order) {
      throw apiError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn hàng.");
    }

    return projectOrderDetail(order as unknown as OrderRecord, role);
  }

  // 5. PATCH /api/orders/:id
  async updateOrder(
    rawId: string,
    rawBody: unknown,
    actorId?: string,
  ): Promise<OrderDetailResponse> {
    const id = assertUuid(rawId);
    const input = validateUpdateOrderBody(rawBody);

    interface PreparedNewItem {
      productId: string;
      quantity: number;
      productCodeSnapshot: string;
      productNameSnapshot: string;
      unitSnapshot: ProductUnit;
      unitPriceVndSnapshot: bigint;
      unitWeightKgSnapshot: unknown;
    }

    try {
      const updated = await this.database.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "orders" WHERE id = ${id}::uuid FOR UPDATE`;
        const existing = await tx.order.findUnique({
          where: { id },
          include: ORDER_CONTACT_DETAIL,
        });

        if (!existing) {
          throw apiError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn hàng.");
        }

        if (
          input.expected_version !== undefined &&
          input.expected_version !== existing.version
        ) {
          throw apiError(
            409,
            "CONCURRENT_UPDATE",
            "Đơn hàng đã được thay đổi bởi phiên làm việc khác.",
            [
              {
                field: "expected_version",
                reason: "version_mismatch",
                expected_version: input.expected_version,
                current_version: existing.version,
              },
            ],
          );
        }

        if (existing.status === "CANCELLED") {
          throw apiError(
            409,
            "ORDER_STATE_CONFLICT",
            "Đơn hàng đã hủy chỉ được xem, không thể chỉnh sửa.",
          );
        }

        if (existing.status !== "DRAFT") {
          // handover() takes the same order lock before changing the shipment.
          if (!canEditContact(existing)) {
            throw apiError(409, "ORDER_FULFILLMENT_LOCKED", "Đơn đã bàn giao cho bên vận chuyển, không thể sửa thông tin nhận hàng.");
          }
          if (
            input.order_code !== undefined ||
            input.recipient_name !== undefined ||
            input.expected_delivery_at !== undefined ||
            input.items !== undefined
          ) {
            throw apiError(
              409,
              "ORDER_FULFILLMENT_LOCKED",
              "Sau xác nhận chỉ có thể sửa điện thoại và địa chỉ giao.",
            );
          }
          if (input.expected_version === undefined || input.recipient_phone === null) {
            throw apiError(422, "VALIDATION_FAILED", "Cần phiên bản đơn hiện tại và không được xóa số điện thoại.");
          }
          if ((input.recipient_phone !== undefined && input.recipient_phone !== existing.recipientPhone) ||
              (input.delivery_address !== undefined && input.delivery_address !== existing.deliveryAddress)) {
            // A previously opened draft must be reloaded before handing it over.
            await tx.carrierShipment.updateMany({
              where: { allocation: { orderId: id }, status: "DRAFT" },
              data: { version: { increment: 1 } },
            });
          }
        }

        if (
          input.order_code !== undefined &&
          input.order_code !== existing.orderCode
        ) {
          const duplicate = await tx.order.findUnique({
            where: { orderCode: input.order_code },
            select: { id: true },
          });
          if (duplicate && duplicate.id !== existing.id) {
            throw apiError(409, "ORDER_CODE_DUPLICATE", "Mã đơn đã tồn tại.", [
              { field: "order_code", reason: "duplicate" },
            ]);
          }
        }

        let updatedItemCount = existing.items.length;
        let updatedTotalVnd = computeTotalVndString(existing.items);

        if (input.items !== undefined) {
          const existingItemByProduct = new Map(
            existing.items.map((item) => [item.productId.toLowerCase(), item]),
          );
          const productIds = input.items.map((item) => item.product_id);
          await tx.$queryRaw`SELECT id FROM "products" WHERE id = ANY(${productIds}::uuid[]) ORDER BY id FOR SHARE`;
          const products = await tx.product.findMany({
            where: { id: { in: productIds } },
          });
          const productMap = new Map(
            products.map((product) => [product.id.toLowerCase(), product]),
          );

          const incomingProductIds = new Set(productIds);
          const removedItemIds = existing.items
            .filter((item) => !incomingProductIds.has(item.productId.toLowerCase()))
            .map((item) => item.id);
          const itemsToUpdate: Array<{ id: string; quantity: number; price?: bigint }> = [];
          const itemsToCreate: PreparedNewItem[] = [];
          const resultingItemsForTotal: Array<{
            unitPriceVndSnapshot: bigint;
            quantity: number;
          }> = [];

          for (const item of input.items) {
            const product = productMap.get(item.product_id);
            if (!product) {
              throw apiError(
                404,
                "PRODUCT_NOT_FOUND",
                "Sản phẩm trong đơn hàng không tồn tại.",
                [{ field: "items", reason: "PRODUCT_NOT_FOUND" }],
              );
            }

            const previousItem = existingItemByProduct.get(item.product_id);
            if (previousItem) {
              if (!product.active && item.quantity > previousItem.quantity) {
                throw apiError(
                  422,
                  "PRODUCT_INACTIVE",
                  "Không được tăng số lượng của sản phẩm đã ngừng hoạt động.",
                  [{ field: "items", reason: "PRODUCT_INACTIVE" }],
                );
              }
              const price = item.unit_price_vnd ?? previousItem.unitPriceVndSnapshot;
              if (item.quantity !== previousItem.quantity || price !== previousItem.unitPriceVndSnapshot) {
                itemsToUpdate.push({
                  id: previousItem.id,
                  quantity: item.quantity,
                  ...(price !== previousItem.unitPriceVndSnapshot ? { price } : {}),
                });
              }
              resultingItemsForTotal.push({
                unitPriceVndSnapshot: price,
                quantity: item.quantity,
              });
            } else {
              if (!product.active) {
                throw apiError(
                  422,
                  "PRODUCT_INACTIVE",
                  "Không được thêm sản phẩm ngừng hoạt động vào đơn hàng.",
                  [{ field: "items", reason: "PRODUCT_INACTIVE" }],
                );
              }
              const price = item.unit_price_vnd ?? product.currentUnitPriceVnd;
              itemsToCreate.push(snapshotOrderItem({ ...product, currentUnitPriceVnd: price }, item.quantity));
              resultingItemsForTotal.push({
                unitPriceVndSnapshot: price,
                quantity: item.quantity,
              });
            }
          }

          // Preserve order_items.id PK in-place (diff delete/update/create) for Sprint 2 FK safety
          if (removedItemIds.length > 0) {
            await tx.orderItem.deleteMany({
              where: { id: { in: removedItemIds } },
            });
          }
          for (const line of itemsToUpdate) {
            await tx.orderItem.update({
              where: { id: line.id },
              data: { quantity: line.quantity, ...(line.price !== undefined ? { unitPriceVndSnapshot: line.price } : {}) },
            });
          }
          if (itemsToCreate.length > 0) {
            await tx.orderItem.createMany({
              data: itemsToCreate.map((item) => ({
                orderId: existing.id,
                productId: item.productId,
                quantity: item.quantity,
                productCodeSnapshot: item.productCodeSnapshot,
                productNameSnapshot: item.productNameSnapshot,
                unitSnapshot: item.unitSnapshot,
                unitPriceVndSnapshot: item.unitPriceVndSnapshot,
                unitWeightKgSnapshot: item.unitWeightKgSnapshot as never,
              })),
            });
          }

          updatedItemCount = resultingItemsForTotal.length;
          updatedTotalVnd = computeTotalVndString(resultingItemsForTotal);
        }

        const updatedOrder = await tx.order.update({
          where: { id: existing.id },
          data: {
            ...(input.order_code !== undefined
              ? { orderCode: input.order_code }
              : {}),
            ...(input.recipient_name !== undefined
              ? { recipientName: input.recipient_name }
              : {}),
            ...(input.delivery_address !== undefined
              ? { deliveryAddress: input.delivery_address }
              : {}),
            ...(input.recipient_phone !== undefined ? { recipientPhone: input.recipient_phone } : {}),
            ...(input.expected_delivery_at !== undefined ? { expectedDeliveryAt: input.expected_delivery_at } : {}),
            itemTypeCount: updatedItemCount,
            orderTotalVnd: updatedTotalVnd,
            version: { increment: 1 },
            ...(actorId !== undefined ? { updatedById: actorId } : {}),
          },
          include: ORDER_CONTACT_DETAIL,
        });

        await writeAuditLog(tx, {
          actorId: actorId ?? null,
          action: "ORDER_UPDATED",
          reason: input.reason,
          entityType: "ORDER",
          entityId: existing.id,
          beforeState: {
            order_code: existing.orderCode,
            recipient_name: existing.recipientName,
            delivery_address: existing.deliveryAddress,
            recipient_phone: existing.recipientPhone,
            expected_delivery_at: existing.expectedDeliveryAt?.toISOString() ?? null,
            status: existing.status,
            version: existing.version,
            item_type_count: existing.items.length,
            order_total_vnd: computeTotalVndString(existing.items),
            items: existing.items.map((item) => ({
              product_id: item.productId,
              quantity: item.quantity,
              unit_price_vnd: item.unitPriceVndSnapshot.toString(),
            })),
          },
          afterState: {
            order_code: updatedOrder.orderCode,
            recipient_name: updatedOrder.recipientName,
            delivery_address: updatedOrder.deliveryAddress,
            recipient_phone: updatedOrder.recipientPhone,
            expected_delivery_at: updatedOrder.expectedDeliveryAt?.toISOString() ?? null,
            status: updatedOrder.status,
            version: updatedOrder.version,
            item_type_count: updatedItemCount,
            order_total_vnd: updatedTotalVnd,
            items: updatedOrder.items.map((item) => ({
              product_id: item.productId,
              quantity: item.quantity,
              unit_price_vnd: item.unitPriceVndSnapshot.toString(),
            })),
          },
        });

        return updatedOrder;
      });

      return projectOrderDetail(
        updated as unknown as OrderRecord,
        "COORDINATOR",
      );
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw apiError(409, "ORDER_CODE_DUPLICATE", "Mã đơn đã tồn tại.", [
          { field: "order_code", reason: "duplicate" },
        ]);
      }
      throw error;
    }
  }

  // 6. POST /api/orders/:id/confirm
  async confirmOrder(
    rawId: string,
    actorId: string,
    rawBody: unknown,
  ): Promise<OrderDetailResponse> {
    const id = assertUuid(rawId);
    const { warehouseId } = readAllocationCommand(rawBody, false);
    const updated = await this.database.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "orders" WHERE id = ${id}::uuid FOR UPDATE`;
      const existing = await tx.order.findUnique({
        where: { id },
        include: ORDER_INCLUDE_SORTED_ITEMS,
      });

      if (!existing) {
        throw apiError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn hàng.");
      }

      if (existing.status !== "DRAFT") {
        throw apiError(
          409,
          "ORDER_STATE_CONFLICT",
          "Chỉ đơn hàng ở trạng thái DRAFT mới có thể xác nhận.",
        );
      }

      if (existing.items.length === 0) {
        throw apiError(
          422,
          "ORDER_NOT_CONFIRMABLE",
          "Đơn hàng không có dòng sản phẩm hợp lệ để xác nhận.",
        );
      }

      const allocationId = await reserveOrderAllocation(tx, {
        orderId: id, warehouseId, actorId, items: existing.items,
      });

      const confirmedAt = new Date(
        Math.max(Date.now(), existing.createdAt.getTime()),
      );

      const confirmedOrder = await tx.order.update({
        where: { id: existing.id },
        data: {
          status: "CONFIRMED",
          confirmedAt,
          version: { increment: 1 },
          confirmedById: actorId,
          updatedById: actorId,
        },
        include: ORDER_CONTACT_DETAIL,
      });

      await writeAuditLog(tx, {
        actorId: actorId ?? null,
        action: "ORDER_CONFIRMED",
        reason: `Kho ${warehouseId} đã giữ đủ hàng cho toàn bộ đơn.`,
        entityType: "ORDER",
        entityId: existing.id,
        beforeState: { status: existing.status },
        afterState: {
          status: "CONFIRMED",
          confirmed_at: confirmedAt.toISOString(),
          allocation_id: allocationId,
          warehouse_id: warehouseId,
        },
      });

      return confirmedOrder;
    });

    return projectOrderDetail(updated as unknown as OrderRecord, "COORDINATOR");
  }

  async reallocateOrder(rawId: string, actorId: string, rawBody: unknown) {
    const id = assertUuid(rawId);
    const { body, warehouseId } = readAllocationCommand(rawBody, true);
    const allocationId = assertUuid(body.allocation_id as string);
    const reason = parseOptionalCancelReason({ reason: body.reason });
    if (!reason) throw apiError(422, "REASON_REQUIRED", "Nhập lý do phân bổ lại.");
    return this.database.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM orders WHERE id = ${id}::uuid FOR UPDATE`;
      const allocation = await tx.allocation.findFirst({
        where: { id: allocationId, orderId: id, order: { status: "CONFIRMED", closedShortAt: null } },
        include: { items: { include: { orderItem: { select: { productId: true } } } } },
      });
      if (!allocation) throw apiError(404, "ALLOCATION_NOT_FOUND", "Không tìm thấy lô đang xử lý.");
      if (await tx.allocation.count({
        where: { orderId: id, OR: [{ status: "ISSUED" }, { shipments: { some: { handedOverAt: { not: null } } } }] },
      })) throw apiError(409, "ORDER_ALREADY_HANDED_OVER", "Đơn đã có hàng xuất kho hoặc bàn giao.");
      await releaseOrderFulfillmentForCancellation(tx, id, actorId, reason, { allocationId, warehouseId });
      const nextAllocationId = await reserveOrderAllocation(tx, {
        orderId: id, warehouseId, actorId, reason,
        items: allocation.items.map((line) => ({ id: line.orderItemId, productId: line.orderItem.productId, quantity: line.quantity })),
      });
      await tx.order.update({ where: { id }, data: { version: { increment: 1 }, updatedById: actorId } });
      await writeAuditLog(tx, {
        actorId, action: "ORDER_REALLOCATED", entityType: "ORDER", entityId: id, reason,
        beforeState: { allocation_id: allocationId, warehouse_id: allocation.warehouseId },
        afterState: { allocation_id: nextAllocationId, warehouse_id: warehouseId },
      });
      return { allocation_id: nextAllocationId };
    });
  }

  // 7. POST /api/orders/:id/cancel
  async cancelOrder(
    rawId: string,
    actorId?: string,
    rawBody?: unknown,
  ): Promise<OrderDetailResponse> {
    const id = assertUuid(rawId);
    const cancelReason = parseOptionalCancelReason(rawBody);
    if (!cancelReason) throw apiError(422, "REASON_REQUIRED", "Nhập lý do hủy đơn.");
    const updated = await this.database.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "orders" WHERE id = ${id}::uuid FOR UPDATE`;
      const existing = await tx.order.findUnique({
        where: { id },
        include: ORDER_INCLUDE_SORTED_ITEMS,
      });

      if (!existing) {
        throw apiError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn hàng.");
      }

      if (existing.status === "CANCELLED" || existing.closedShortAt) {
        throw apiError(
          409,
          "ORDER_STATE_CONFLICT",
          existing.closedShortAt
            ? "Không thể hủy đơn hàng đã đóng giao thiếu."
            : "Đơn hàng đã ở trạng thái CANCELLED.",
        );
      }

      await releaseOrderFulfillmentForCancellation(
        tx,
        existing.id,
        actorId ?? null,
        cancelReason,
      );

      const cancelledAt = new Date(
        Math.max(Date.now(), existing.createdAt.getTime()),
      );

      const cancelledOrder = await tx.order.update({
        where: { id: existing.id },
        data: {
          status: "CANCELLED",
          cancelledAt,
          ...(cancelReason !== null ? { cancelReason } : {}),
          version: { increment: 1 },
          ...(actorId !== undefined
            ? { cancelledById: actorId, updatedById: actorId }
            : {}),
        },
        include: ORDER_INCLUDE_SORTED_ITEMS,
      });

      await writeAuditLog(tx, {
        actorId: actorId ?? null,
        action: "ORDER_CANCELLED",
        entityType: "ORDER",
        entityId: existing.id,
        beforeState: { status: existing.status },
        afterState: {
          status: "CANCELLED",
          cancelled_at: cancelledAt.toISOString(),
        },
        reason: cancelReason,
      });

      return cancelledOrder;
    });

    return projectOrderDetail(updated as unknown as OrderRecord, "COORDINATOR");
  }

  // 8. POST /api/order-imports/csv
  async importCsvOrders(
    userId: string,
    fileBuffer: Buffer,
  ): Promise<CsvImportSuccessResponse> {
    return importCsvOrderBatch(this.database, userId, fileBuffer);
  }

  // 9. GET /api/orders/:id/availability
  async getOrderAvailability(
    rawId: string,
  ): Promise<OrderAvailabilityResponse> {
    const id = assertUuid(rawId);
    const order = await this.database.order.findUnique({
      where: { id },
      include: ORDER_INCLUDE_SORTED_ITEMS,
    });

    if (!order) {
      throw apiError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn hàng.");
    }

    const productIds = order.items.map((item) => item.productId);
    const activeWarehouses = await this.database.warehouse.findMany({
      where: { active: true },
      orderBy: [{ warehouseCode: "asc" }, { id: "asc" }],
      include: {
        inventories: {
          where: { productId: { in: productIds } },
        },
      },
    });

    const warehouseResults: OrderAvailabilityWarehouseResponse[] =
      activeWarehouses.map((warehouse) => {
        const invByProductId = new Map(
          warehouse.inventories.map((inv) => [inv.productId, inv]),
        );

        let hasShortage = false;
        let hasUnknown = false;

        const items: OrderAvailabilityItemResponse[] = order.items.map(
          (orderItem) => {
            const inv = invByProductId.get(orderItem.productId);
            if (!inv) {
              hasUnknown = true;
              return {
                product_code: orderItem.productCodeSnapshot,
                product_name: orderItem.productNameSnapshot,
                unit: orderItem.unitSnapshot as ProductUnit,
                required_quantity: orderItem.quantity,
                available_quantity: null,
                shortage_quantity: null,
                status: "UNKNOWN",
              };
            }

            const availableQuantity = inv.quantity - (inv.reservedQuantity ?? 0);
            if (availableQuantity >= orderItem.quantity) {
              return {
                product_code: orderItem.productCodeSnapshot,
                product_name: orderItem.productNameSnapshot,
                unit: orderItem.unitSnapshot as ProductUnit,
                required_quantity: orderItem.quantity,
                available_quantity: availableQuantity,
                shortage_quantity: 0,
                status: "ENOUGH",
              };
            }

            hasShortage = true;
            return {
              product_code: orderItem.productCodeSnapshot,
              product_name: orderItem.productNameSnapshot,
              unit: orderItem.unitSnapshot as ProductUnit,
              required_quantity: orderItem.quantity,
              available_quantity: availableQuantity,
              shortage_quantity: orderItem.quantity - availableQuantity,
              status: "SHORTAGE",
            };
          },
        );
        let warehouseStatus: AvailabilityStatus = "ENOUGH";
        if (hasShortage) {
          warehouseStatus = "SHORTAGE";
        } else if (hasUnknown) {
          warehouseStatus = "UNKNOWN";
        }

        return {
          warehouse_id: warehouse.id,
          warehouse_code: warehouse.warehouseCode,
          warehouse_name: warehouse.name,
          status: warehouseStatus,
          items,
        };
      });

    return {
      order_id: order.id,
      order_code: order.orderCode,
      calculated_at: new Date().toISOString(),
      reservation_created: false,
      can_confirm: order.status === "DRAFT" && order.items.length > 0 && warehouseResults.some((warehouse) => warehouse.status === "ENOUGH"),
      distance_ranking: "UNAVAILABLE",
      warehouses: warehouseResults,
    };
  }
}
