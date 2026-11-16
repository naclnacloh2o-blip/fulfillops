import { Injectable } from "@nestjs/common";
import { DatabaseService } from "../../database/database.service";
import { apiError } from "../auth/api-error";
import {
  assertUuid,
  validateInventoryListQuery,
  validateSetInventoryBody,
} from "./inventory.validation";

const INVENTORY_INCLUDE_PRODUCT = {
  product: { select: { productCode: true, name: true, unit: true } },
} as const;

type InventoryWithProduct = {
  id: string;
  warehouseId: string;
  productId: string;
  quantity: number;
  updatedAt: Date;
  product: { productCode: string; name: string; unit: string };
};

function projectInventory(item: InventoryWithProduct) {
  return {
    id: item.id,
    warehouse_id: item.warehouseId,
    product_id: item.productId,
    product_code: item.product.productCode,
    product_name: item.product.name,
    unit: item.product.unit,
    quantity: item.quantity,
    updated_at: item.updatedAt.toISOString(),
  };
}

@Injectable()
export class InventoryService {
  constructor(private readonly database: DatabaseService) {}

  async listInventory(
    rawWarehouseId: string,
    rawQuery: Record<string, unknown>,
  ) {
    const warehouseId = assertUuid(rawWarehouseId);
    const query = validateInventoryListQuery(rawQuery);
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
      items: records.map((record) =>
        projectInventory(record as unknown as InventoryWithProduct),
      ),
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

  async setInventory(
    rawWarehouseId: string,
    rawProductId: string,
    rawBody: unknown,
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
      if (!warehouses[0].active) {
        throw apiError(
          422,
          "WAREHOUSE_INACTIVE",
          "Không thể ghi tồn cho kho đã ngừng hoạt động.",
        );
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
      if (!products[0].active) {
        throw apiError(
          422,
          "PRODUCT_INACTIVE",
          "Không thể ghi tồn cho sản phẩm đã ngừng hoạt động.",
        );
      }

      return tx.inventory.upsert({
        where: { warehouseId_productId: { warehouseId, productId } },
        update: { quantity: input.quantity },
        create: { warehouseId, productId, quantity: input.quantity },
        include: INVENTORY_INCLUDE_PRODUCT,
      });
    });
    return projectInventory(saved as unknown as InventoryWithProduct);
  }
}
