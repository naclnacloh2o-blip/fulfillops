import { Injectable } from "@nestjs/common";
import { DatabaseService } from "../../database/database.service";
import { apiError } from "../auth/api-error";
import { UserRole } from "../auth/auth.types";
import {
  decodeAndValidateCsvGroups,
  throwCsvValidationFailed,
} from "./csv-import.parser";
import { projectOrderDetail, projectOrderListItem } from "./orders.projection";
import {
  AvailabilityStatus,
  CsvImportSuccessResponse,
  CsvRowErrorDetail,
  OrderAvailabilityItemResponse,
  OrderAvailabilityResponse,
  OrderAvailabilityWarehouseResponse,
  OrderDetailResponse,
  OrderListItemResponse,
  OrderRecord,
  PaginatedResponse,
  ProductUnit,
} from "./orders.types";
import {
  assertUuid,
  CODE_PATTERN,
  validateCreateOrderBody,
  validateListOrdersQuery,
  validateUpdateOrderBody,
} from "./orders.validation";

function isUniqueConstraintError(error: unknown): boolean {
  return (
    Boolean(error) &&
    typeof error === "object" &&
    "code" in (error as Record<string, unknown>) &&
    (error as { code?: unknown }).code === "P2002"
  );
}

const ORDER_INCLUDE_SORTED_ITEMS = {
  items: {
    orderBy: [{ productCodeSnapshot: "asc" as const }, { id: "asc" as const }],
  },
};

const CSV_IMPORT_TRANSACTION_TIMEOUT_MS = 30_000;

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

    const latestOrder = await this.database.order.findFirst({
      where: { orderCode: { startsWith: prefix } },
      orderBy: { orderCode: "desc" },
      select: { orderCode: true },
    });

    let nextSeq = 1;
    if (latestOrder) {
      const suffix = latestOrder.orderCode.slice(prefix.length);
      if (/^[0-9]+$/.test(suffix)) {
        nextSeq = Number(suffix) + 1;
      }
    }

    const padded = String(nextSeq).padStart(3, "0");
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
        await tx.$queryRaw`SELECT id FROM "products" WHERE id = ANY(${productIds}::uuid[]) ORDER BY id FOR UPDATE`;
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

        return tx.order.create({
          data: {
            orderCode: input.order_code,
            recipientName: input.recipient_name,
            deliveryAddress: input.delivery_address,
            status: "DRAFT",
            createdById: userId,
            items: {
              create: input.items.map((item) => {
                const product = productMap.get(item.product_id)!;
                return {
                  productId: product.id,
                  quantity: item.quantity,
                  productCodeSnapshot: product.productCode,
                  productNameSnapshot: product.name,
                  unitSnapshot: product.unit,
                  unitPriceVndSnapshot: product.currentUnitPriceVnd,
                  unitWeightKgSnapshot: product.unitWeightKg,
                };
              }),
            },
          },
          include: ORDER_INCLUDE_SORTED_ITEMS,
        });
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
  ): Promise<PaginatedResponse<OrderListItemResponse>> {
    const query = validateListOrdersQuery(rawQuery);
    const where = {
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
    };

    const skip = (query.page - 1) * query.page_size;
    const [totalItems, orders] = await Promise.all([
      this.database.order.count({ where }),
      this.database.order.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        skip,
        take: query.page_size,
        include: ORDER_INCLUDE_SORTED_ITEMS,
      }),
    ]);

    const items = (orders as unknown as OrderRecord[]).map((order) =>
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

  // 4. GET /api/orders/:id
  async getOrderById(
    role: UserRole,
    rawId: string,
  ): Promise<OrderDetailResponse> {
    const id = assertUuid(rawId);
    const order = await this.database.order.findUnique({
      where: { id },
      include: ORDER_INCLUDE_SORTED_ITEMS,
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
          include: ORDER_INCLUDE_SORTED_ITEMS,
        });

        if (!existing) {
          throw apiError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn hàng.");
        }

        if (existing.status === "CANCELLED") {
          throw apiError(
            409,
            "ORDER_STATE_CONFLICT",
            "Đơn hàng đã hủy chỉ được xem, không thể chỉnh sửa.",
          );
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

        let preparedItems: PreparedNewItem[] | undefined;
        if (input.items !== undefined) {
          const existingItemByProduct = new Map(
            existing.items.map((item) => [item.productId.toLowerCase(), item]),
          );
          const productIds = input.items.map((item) => item.product_id);
          await tx.$queryRaw`SELECT id FROM "products" WHERE id = ANY(${productIds}::uuid[]) ORDER BY id FOR UPDATE`;
          const products = await tx.product.findMany({
            where: { id: { in: productIds } },
          });
          const productMap = new Map(
            products.map((product) => [product.id.toLowerCase(), product]),
          );
          preparedItems = [];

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
              preparedItems.push({
                productId: previousItem.productId,
                quantity: item.quantity,
                productCodeSnapshot: previousItem.productCodeSnapshot,
                productNameSnapshot: previousItem.productNameSnapshot,
                unitSnapshot: previousItem.unitSnapshot as ProductUnit,
                unitPriceVndSnapshot: previousItem.unitPriceVndSnapshot,
                unitWeightKgSnapshot: previousItem.unitWeightKgSnapshot,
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
              preparedItems.push({
                productId: product.id,
                quantity: item.quantity,
                productCodeSnapshot: product.productCode,
                productNameSnapshot: product.name,
                unitSnapshot: product.unit as ProductUnit,
                unitPriceVndSnapshot: product.currentUnitPriceVnd,
                unitWeightKgSnapshot: product.unitWeightKg,
              });
            }
          }
        }

        if (preparedItems !== undefined) {
          await tx.orderItem.deleteMany({
            where: { orderId: existing.id },
          });
          await tx.orderItem.createMany({
            data: preparedItems.map((item) => ({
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

        return tx.order.update({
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
          },
          include: ORDER_INCLUDE_SORTED_ITEMS,
        });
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
  async confirmOrder(rawId: string): Promise<OrderDetailResponse> {
    const id = assertUuid(rawId);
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

      const confirmedAt = new Date(
        Math.max(Date.now(), existing.createdAt.getTime()),
      );

      return tx.order.update({
        where: { id: existing.id },
        data: {
          status: "CONFIRMED",
          confirmedAt,
        },
        include: ORDER_INCLUDE_SORTED_ITEMS,
      });
    });

    return projectOrderDetail(updated as unknown as OrderRecord, "COORDINATOR");
  }

  // 7. POST /api/orders/:id/cancel
  async cancelOrder(rawId: string): Promise<OrderDetailResponse> {
    const id = assertUuid(rawId);
    const updated = await this.database.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "orders" WHERE id = ${id}::uuid FOR UPDATE`;
      const existing = await tx.order.findUnique({
        where: { id },
        include: ORDER_INCLUDE_SORTED_ITEMS,
      });

      if (!existing) {
        throw apiError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn hàng.");
      }

      if (existing.status === "CANCELLED") {
        throw apiError(
          409,
          "ORDER_STATE_CONFLICT",
          "Đơn hàng đã ở trạng thái CANCELLED.",
        );
      }

      const cancelledAt = new Date(
        Math.max(Date.now(), existing.createdAt.getTime()),
      );

      return tx.order.update({
        where: { id: existing.id },
        data: {
          status: "CANCELLED",
          cancelledAt,
        },
        include: ORDER_INCLUDE_SORTED_ITEMS,
      });
    });

    return projectOrderDetail(updated as unknown as OrderRecord, "COORDINATOR");
  }

  // 8. POST /api/order-imports/csv
  async importCsvOrders(
    userId: string,
    fileBuffer: Buffer,
  ): Promise<CsvImportSuccessResponse> {
    const { groups, validationErrors } = decodeAndValidateCsvGroups(fileBuffer);
    const allValidationErrors: CsvRowErrorDetail[] = [...validationErrors];

    const allProductCodes = Array.from(
      new Set(groups.flatMap((g) => g.items.map((item) => item.product_code))),
    ).filter((code) => CODE_PATTERN.test(code));

    const allOrderCodes = groups.map((g) => g.order_code);

    const [products, existingOrders] = await Promise.all([
      allProductCodes.length > 0
        ? this.database.product.findMany({
            where: { productCode: { in: allProductCodes } },
          })
        : Promise.resolve([]),
      allOrderCodes.length > 0
        ? this.database.order.findMany({
            where: { orderCode: { in: allOrderCodes } },
            select: { orderCode: true },
          })
        : Promise.resolve([]),
    ]);

    const productByCode = new Map(products.map((p) => [p.productCode, p]));
    const existingOrderCodeSet = new Set(
      existingOrders.map((o) => o.orderCode),
    );

    for (const group of groups) {
      for (const item of group.items) {
        if (!CODE_PATTERN.test(item.product_code)) continue;
        const product = productByCode.get(item.product_code);
        if (!product) {
          allValidationErrors.push({
            row: item.row,
            field: "product_code",
            reason: "PRODUCT_NOT_FOUND",
          });
        } else if (!product.active) {
          allValidationErrors.push({
            row: item.row,
            field: "product_code",
            reason: "PRODUCT_INACTIVE",
          });
        }
      }
    }

    if (allValidationErrors.length > 0) {
      allValidationErrors.sort((a, b) => a.row - b.row);
      throwCsvValidationFailed(allValidationErrors);
    }

    const duplicateOrderErrors: CsvRowErrorDetail[] = [];
    for (const group of groups) {
      if (existingOrderCodeSet.has(group.order_code)) {
        duplicateOrderErrors.push({
          row: group.first_row,
          field: "order_code",
          reason: "ORDER_CODE_DUPLICATE",
        });
      }
    }

    if (duplicateOrderErrors.length > 0) {
      throw apiError(
        409,
        "ORDER_CODE_DUPLICATE",
        "Mã đơn trong file CSV đã tồn tại trong hệ thống.",
        duplicateOrderErrors,
      );
    }

    let createdOrderCount = 0;
    let createdItemCount = 0;

    try {
      await this.database.$transaction(
        async (tx) => {
          await tx.$queryRaw`SELECT id FROM "products" WHERE product_code = ANY(${allProductCodes}::text[]) ORDER BY id FOR UPDATE`;
          const lockedProducts = await tx.product.findMany({
            where: { productCode: { in: allProductCodes } },
          });
          const lockedProductByCode = new Map(
            lockedProducts.map((product) => [product.productCode, product]),
          );
          const activeRaceErrors: CsvRowErrorDetail[] = [];
          for (const group of groups) {
            for (const item of group.items) {
              const product = lockedProductByCode.get(item.product_code);
              if (!product) {
                activeRaceErrors.push({
                  row: item.row,
                  field: "product_code",
                  reason: "PRODUCT_NOT_FOUND",
                });
              } else if (!product.active) {
                activeRaceErrors.push({
                  row: item.row,
                  field: "product_code",
                  reason: "PRODUCT_INACTIVE",
                });
              }
            }
          }
          if (activeRaceErrors.length > 0) {
            activeRaceErrors.sort((a, b) => a.row - b.row);
            throwCsvValidationFailed(activeRaceErrors);
          }

          for (const group of groups) {
            await tx.order.create({
              data: {
                orderCode: group.order_code,
                recipientName: group.recipient_name,
                deliveryAddress: group.delivery_address,
                status: "DRAFT",
                createdById: userId,
                items: {
                  create: group.items.map((item) => {
                    const product = lockedProductByCode.get(item.product_code)!;
                    return {
                      productId: product.id,
                      quantity: item.quantity,
                      productCodeSnapshot: product.productCode,
                      productNameSnapshot: product.name,
                      unitSnapshot: product.unit,
                      unitPriceVndSnapshot: product.currentUnitPriceVnd,
                      unitWeightKgSnapshot: product.unitWeightKg,
                    };
                  }),
                },
              },
            });
            createdOrderCount += 1;
            createdItemCount += group.items.length;
          }
        },
        { timeout: CSV_IMPORT_TRANSACTION_TIMEOUT_MS },
      );
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw apiError(
          409,
          "ORDER_CODE_DUPLICATE",
          "Mã đơn đã tồn tại do xung đột khi ghi dữ liệu.",
          [{ field: "order_code", reason: "ORDER_CODE_DUPLICATE" }],
        );
      }
      throw error;
    }

    return {
      created_order_count: createdOrderCount,
      created_item_count: createdItemCount,
      status: "DRAFT",
    };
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

            if (inv.quantity >= orderItem.quantity) {
              return {
                product_code: orderItem.productCodeSnapshot,
                product_name: orderItem.productNameSnapshot,
                unit: orderItem.unitSnapshot as ProductUnit,
                required_quantity: orderItem.quantity,
                available_quantity: inv.quantity,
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
              available_quantity: inv.quantity,
              shortage_quantity: orderItem.quantity - inv.quantity,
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
      warehouses: warehouseResults,
    };
  }
}
