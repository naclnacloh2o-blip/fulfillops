import { Injectable } from "@nestjs/common";
import { DatabaseService } from "../../database/database.service";
import { Prisma } from "../../generated/prisma/client";
import { apiError } from "../auth/api-error";
import {
  assertUuid,
  validateInventoryListQuery,
  validateMovementListQuery,
  validateSetInventoryBody,
} from "./inventory.validation";

const INVENTORY_INCLUDE_PRODUCT = {
  product: { select: { productCode: true, name: true, unit: true } },
} as const;

type InventoryWithProduct = Prisma.InventoryGetPayload<{
  include: typeof INVENTORY_INCLUDE_PRODUCT;
}>;

function projectInventory(item: InventoryWithProduct) {
  return {
    id: item.id,
    warehouse_id: item.warehouseId,
    product_id: item.productId,
    product_code: item.product.productCode,
    product_name: item.product.name,
    unit: item.product.unit,
    quantity: item.quantity,
    reserved_quantity: item.reservedQuantity,
    available_quantity: item.quantity - item.reservedQuantity,
    version: item.version,
    updated_by: item.updatedById,
    updated_at: item.updatedAt.toISOString(),
  };
}

@Injectable()
export class InventoryService {
  constructor(private readonly database: DatabaseService) {}

  async listInventory(
    rawWarehouseId: string,
    rawQuery: Record<string, unknown>,
    actor?: { id: string; role: string },
  ) {
    const warehouseId = assertUuid(rawWarehouseId);
    const query = validateInventoryListQuery(rawQuery);
    if (actor?.role === "WAREHOUSE_STAFF") {
      const staff = await this.database.user.findUnique({ where: { id: actor.id }, select: { warehouseId: true } });
      if (!staff?.warehouseId || staff.warehouseId !== warehouseId) {
        throw apiError(403, "WAREHOUSE_SCOPE_FORBIDDEN", "Bạn chỉ được xem tồn kho thuộc kho được phân công.");
      }
    }
    const warehouse = await this.database.warehouse.findUnique({
      where: { id: warehouseId },
      select: { id: true },
    });
    if (!warehouse) {
      throw apiError(404, "WAREHOUSE_NOT_FOUND", "Không tìm thấy kho.");
    }

    let productId: string | undefined;
    if (query.product_code !== undefined) {
      const product = await this.database.product.findUnique({
        where: { productCode: query.product_code },
        select: { id: true },
      });
      if (!product) {
        throw apiError(404, "PRODUCT_NOT_FOUND", "Không tìm thấy sản phẩm.");
      }
      productId = product.id;
    }

    const where = {
      warehouseId,
      ...(productId === undefined ? {} : { productId }),
    };
    const [records, totalItems] = await Promise.all([
      this.database.inventory.findMany({
        where,
        orderBy: [{ product: { productCode: "asc" } }, { id: "asc" }],
        skip: (query.page - 1) * query.page_size,
        take: query.page_size,
        include: INVENTORY_INCLUDE_PRODUCT,
      }),
      this.database.inventory.count({ where }),
    ]);

    const response: Record<string, unknown> = {
      items: records.map(projectInventory),
      pagination: {
        page: query.page,
        page_size: query.page_size,
        total_items: totalItems,
        total_pages:
          totalItems === 0 ? 0 : Math.ceil(totalItems / query.page_size),
      },
    };
    if (query.product_code !== undefined) {
      response.inventory_status = totalItems === 0 ? "UNKNOWN" : "KNOWN";
    }
    return response;
  }

  async listMovements(
    rawWarehouseId: string,
    rawProductId: string,
    rawQuery: Record<string, unknown>,
  ) {
    const warehouseId = assertUuid(rawWarehouseId);
    const productId = assertUuid(rawProductId);
    const { page, page_size, movement_type, from, to } = validateMovementListQuery(rawQuery);
    const [warehouse, product] = await Promise.all([
      this.database.warehouse.findUnique({ where: { id: warehouseId }, select: { id: true } }),
      this.database.product.findUnique({ where: { id: productId }, select: { id: true } }),
    ]);
    if (!warehouse) throw apiError(404, "WAREHOUSE_NOT_FOUND", "Không tìm thấy kho.");
    if (!product) throw apiError(404, "PRODUCT_NOT_FOUND", "Không tìm thấy sản phẩm.");

    const where = {
      warehouseId,
      productId,
      ...(movement_type ? { movementType: movement_type as any } : {}),
      ...(from || to ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lt: to } : {}) } } : {}),
    };
    const [movements, total] = await this.database.$transaction([
      this.database.inventoryMovement.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * page_size,
        take: page_size,
      }),
      this.database.inventoryMovement.count({ where }),
    ], { isolationLevel: "RepeatableRead" });
    return {
      items: movements.map((row) => ({
        id: row.id,
        movement_type: row.movementType,
        before_on_hand: row.beforeOnHand,
        delta_on_hand: row.deltaOnHand,
        after_on_hand: row.afterOnHand,
        before_reserved: row.beforeReserved,
        delta_reserved: row.deltaReserved,
        after_reserved: row.afterReserved,
        reference_type: row.referenceType,
        reference_id: row.referenceId,
        actor_id: row.actorId,
        reason: row.reason,
        created_at: row.createdAt.toISOString(),
      })),
      pagination: { page, page_size, total_items: total, total_pages: Math.ceil(total / page_size) },
    };
  }

  async setInventory(
    rawWarehouseId: string,
    rawProductId: string,
    rawBody: unknown,
    actorId: string,
  ) {
    const warehouseId = assertUuid(rawWarehouseId);
    const productId = assertUuid(rawProductId);
    const input = validateSetInventoryBody(rawBody);

    const saved = await this.database.$transaction(async (tx) => {
      const warehouses = await tx.$queryRaw<Array<{ id: string; active: boolean }>>`
        SELECT id, active
        FROM "warehouses"
        WHERE id = ${warehouseId}::uuid
        FOR UPDATE
      `;
      if (warehouses.length === 0) {
        throw apiError(404, "WAREHOUSE_NOT_FOUND", "Không tìm thấy kho.");
      }

      const products = await tx.$queryRaw<Array<{ id: string; active: boolean }>>`
        SELECT id, active
        FROM "products"
        WHERE id = ${productId}::uuid
        FOR UPDATE
      `;
      if (products.length === 0) {
        throw apiError(404, "PRODUCT_NOT_FOUND", "Không tìm thấy sản phẩm.");
      }

      const existing = await tx.inventory.findUnique({
        where: { warehouseId_productId: { warehouseId, productId } },
        select: { quantity: true, reservedQuantity: true, version: true },
      });

      const expectedVersion = existing ? input.expected_version : (input.expected_version ?? 0);
      if (expectedVersion !== (existing?.version ?? 0)) {
        throw apiError(
          409,
          "CONCURRENT_UPDATE",
          "Dữ liệu tồn kho đã thay đổi. Vui lòng tải lại trước khi cập nhật.",
          [{
            field: "expected_version",
            reason: expectedVersion === undefined ? "version_required" : "version_mismatch",
          }],
        );
      }

      if (existing && input.quantity < existing.reservedQuantity) {
        throw apiError(
          422,
          "INVALID_QUANTITY",
          "Số lượng tồn kho không thể nhỏ hơn lượng đang giữ hàng.",
          [{ field: "quantity", reason: "below_reserved" }],
        );
      }

      const updated = await tx.inventory.upsert({
        where: { warehouseId_productId: { warehouseId, productId } },
        update: {
          quantity: input.quantity,
          version: { increment: 1 },
          updatedById: actorId,
        },
        create: {
          warehouseId,
          productId,
          quantity: input.quantity,
          updatedById: actorId,
        },
        include: INVENTORY_INCLUDE_PRODUCT,
      });

      const beforeOnHand = existing ? existing.quantity : 0;
      const beforeReserved = existing ? existing.reservedQuantity : 0;
      await tx.inventoryMovement.create({
        data: {
          warehouseId,
          productId,
          movementType: existing ? "ADJUST" : "INIT",
          beforeOnHand,
          deltaOnHand: input.quantity - beforeOnHand,
          afterOnHand: input.quantity,
          beforeReserved,
          deltaReserved: 0,
          afterReserved: beforeReserved,
          referenceType: "MANUAL",
          reason: input.reason,
          actorId,
        },
      });

      return updated;
    });
    return projectInventory(saved);
  }
}
