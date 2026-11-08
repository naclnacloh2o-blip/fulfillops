import { Injectable } from "@nestjs/common";
import { DatabaseService } from "../../database/database.service";
import { apiError } from "../auth/api-error";
import { UserRole } from "../auth/auth.types";
import {
  projectOrderDetail,
  projectOrderListItem,
} from "./orders.projection";
import {
  OrderDetailResponse,
  OrderListItemResponse,
  OrderRecord,
  PaginatedResponse,
  ProductUnit,
} from "./orders.types";
import {
  assertUuid,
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

@Injectable()
export class OrdersService {
  constructor(private readonly database: DatabaseService) {}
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

  async createOrder(
    userId: string,
    rawBody: unknown,
  ): Promise<OrderDetailResponse> {
    const input = validateCreateOrderBody(rawBody);
    const productIds = input.items.map((item) => item.product_id);

    const products = await this.database.product.findMany({
      where: { id: { in: productIds } },
    });

    const productMap = new Map(products.map((p) => [p.id.toLowerCase(), p]));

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

    const existingOrder = await this.database.order.findUnique({
      where: { orderCode: input.order_code },
      select: { id: true },
    });
    if (existingOrder) {
      throw apiError(
        409,
        "ORDER_CODE_DUPLICATE",
        "Mã đơn đã tồn tại.",
        [{ field: "order_code", reason: "duplicate" }],
      );
    }

    try {
      const created = await this.database.order.create({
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

      return projectOrderDetail(
        created as unknown as OrderRecord,
        "COORDINATOR",
      );
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw apiError(
          409,
          "ORDER_CODE_DUPLICATE",
          "Mã đơn đã tồn tại.",
          [{ field: "order_code", reason: "duplicate" }],
        );
      }
      throw error;
    }
  }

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


  async updateOrder(
    rawId: string,
    rawBody: unknown,
  ): Promise<OrderDetailResponse> {
    const id = assertUuid(rawId);
    const input = validateUpdateOrderBody(rawBody);

    const existing = await this.database.order.findUnique({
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
      const duplicate = await this.database.order.findUnique({
        where: { orderCode: input.order_code },
        select: { id: true },
      });
      if (duplicate && duplicate.id !== existing.id) {
        throw apiError(
          409,
          "ORDER_CODE_DUPLICATE",
          "Mã đơn đã tồn tại.",
          [{ field: "order_code", reason: "duplicate" }],
        );
      }
    }

    const existingItemByProduct = new Map(
      existing.items.map((item) => [item.productId.toLowerCase(), item]),
    );

    interface PreparedNewItem {
      productId: string;
      quantity: number;
      productCodeSnapshot: string;
      productNameSnapshot: string;
      unitSnapshot: ProductUnit;
      unitPriceVndSnapshot: bigint;
      unitWeightKgSnapshot: unknown;
    }

    let preparedItems: PreparedNewItem[] | undefined;

    if (input.items !== undefined) {
      const productIds = input.items.map((item) => item.product_id);
      const products = await this.database.product.findMany({
        where: { id: { in: productIds } },
      });
      const productMap = new Map(products.map((p) => [p.id.toLowerCase(), p]));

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
          // Giữ nguyên toàn bộ snapshot lịch sử của dòng đã có trước PATCH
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

    try {
      const updated = await this.database.$transaction(async (tx) => {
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
        throw apiError(
          409,
          "ORDER_CODE_DUPLICATE",
          "Mã đơn đã tồn tại.",
          [{ field: "order_code", reason: "duplicate" }],
        );
      }
      throw error;
    }
  }

 
  async confirmOrder(rawId: string): Promise<OrderDetailResponse> {
    const id = assertUuid(rawId);
    const existing = await this.database.order.findUnique({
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

    const updated = await this.database.order.update({
      where: { id: existing.id },
      data: {
        status: "CONFIRMED",
        confirmedAt,
      },
      include: ORDER_INCLUDE_SORTED_ITEMS,
    });

    return projectOrderDetail(updated as unknown as OrderRecord, "COORDINATOR");
  }


  async cancelOrder(rawId: string): Promise<OrderDetailResponse> {
    const id = assertUuid(rawId);
    const existing = await this.database.order.findUnique({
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

    const updated = await this.database.order.update({
      where: { id: existing.id },
      data: {
        status: "CANCELLED",
        cancelledAt,
      },
      include: ORDER_INCLUDE_SORTED_ITEMS,
    });

    return projectOrderDetail(updated as unknown as OrderRecord, "COORDINATOR");
  }
}