import { Injectable } from "@nestjs/common";
import { DatabaseService } from "../../database/database.service";
import { Prisma, ProductUnit } from "../../generated/prisma/client";
import { apiError } from "../auth/api-error";
import { projectProduct } from "./products.projection";
import { ProductListQuery, ProductWriteInput } from "./products.validation";

function isUniqueError(error: unknown): boolean {
  return error !== null && typeof error === "object" && "code" in error && (error as { code?: unknown }).code === "P2002";
}

@Injectable()
export class ProductsService {
  constructor(private db: DatabaseService) {}

  async create(dto: ProductWriteInput, actorId?: string) {
    try {
      const product = await this.db.$transaction(async (tx) => {
        const created = await tx.product.create({ data: {
          productCode: dto.product_code!, name: dto.name!, unit: dto.unit as any,
          currentUnitPriceVnd: BigInt(dto.current_unit_price_vnd!), unitWeightKg: dto.unit_weight_kg, active: true,
        } });
        if (actorId) await tx.auditLog.create({ data: { actorId, action: "PRODUCT_CREATED", entityType: "PRODUCT", entityId: created.id, afterState: { product_code: created.productCode, name: created.name, unit: created.unit, active: created.active } } });
        return created;
      });
      return projectProduct(product);
    } catch (error) {
      if (isUniqueError(error)) throw apiError(409, "PRODUCT_CODE_DUPLICATE", "Mã sản phẩm đã tồn tại.", [{ field: "product_code", reason: "duplicate" }]);
      throw error;
    }
  }

  async findAll(query: ProductListQuery, includePrice: boolean) {
    const where = {
      ...(query.active !== undefined ? { active: query.active } : {}),
      ...(query.q ? { OR: [
        { productCode: { contains: query.q, mode: "insensitive" as const } },
        { name: { contains: query.q, mode: "insensitive" as const } },
      ] } : {}),
    };
    const [items, total] = await Promise.all([
      this.db.product.findMany({ where, orderBy: [{ productCode: "asc" }, { id: "asc" }], skip: (query.page - 1) * query.page_size, take: query.page_size }),
      this.db.product.count({ where }),
    ]);
    return { items: items.map((item) => projectProduct(item, includePrice)), pagination: { page: query.page, page_size: query.page_size, total_items: total, total_pages: Math.ceil(total / query.page_size) } };
  }

  async findOne(id: string, includePrice: boolean) {
    const product = await this.db.product.findUnique({ where: { id } });
    if (!product) throw apiError(404, "PRODUCT_NOT_FOUND", "Không tìm thấy sản phẩm.");
    return projectProduct(product, includePrice);
  }

  async update(id: string, dto: ProductWriteInput, actorId?: string) {
    const data: Prisma.ProductUncheckedUpdateInput = {};
    if (dto.product_code !== undefined) data.productCode = dto.product_code;
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.unit !== undefined) data.unit = dto.unit as ProductUnit;
    if (dto.unit_weight_kg !== undefined) data.unitWeightKg = dto.unit_weight_kg;
    if (dto.active !== undefined) data.active = dto.active;
    if (dto.current_unit_price_vnd !== undefined) data.currentUnitPriceVnd = BigInt(dto.current_unit_price_vnd);
    try {
      const updated = await this.db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM products WHERE id = ${id}::uuid FOR UPDATE`;
        const existing = await tx.product.findUnique({ where: { id } });
        if (!existing) throw apiError(404, "PRODUCT_NOT_FOUND", "Không tìm thấy sản phẩm.");
        const changesUnit = dto.unit !== undefined && dto.unit !== existing.unit;
        const deactivates = dto.active === false && existing.active;
        if (changesUnit || deactivates) {
          const inventory = await tx.inventory.aggregate({ where: { productId: id }, _sum: { quantity: true, reservedQuantity: true } });
          const hasStock = (inventory._sum.quantity ?? 0) > 0 || (inventory._sum.reservedQuantity ?? 0) > 0;
          if (hasStock && dto.acknowledge_warnings !== true) throw apiError(409, "CATALOG_CONFIRMATION_REQUIRED", "Sản phẩm còn tồn kho hoặc tồn giữ. Cần xác nhận cảnh báo trước khi thay đổi.", [{ field: "acknowledge_warnings", reason: changesUnit ? "unit_change_with_stock" : "deactivate_with_stock" }]);
        }
        const saved = await tx.product.update({ where: { id }, data });
        if (actorId) await tx.auditLog.create({ data: { actorId, action: "PRODUCT_UPDATED", entityType: "PRODUCT", entityId: id, beforeState: { product_code: existing.productCode, name: existing.name, unit: existing.unit, active: existing.active }, afterState: { product_code: saved.productCode, name: saved.name, unit: saved.unit, active: saved.active }, reason: changesUnit ? "Xác nhận đổi đơn vị tính mà không quy đổi tồn kho" : deactivates ? "Xác nhận ngừng hoạt động danh mục" : null } });
        return saved;
      });
      return projectProduct(updated);
    } catch (error) {
      if (isUniqueError(error)) throw apiError(409, "PRODUCT_CODE_DUPLICATE", "Mã sản phẩm đã tồn tại.", [{ field: "product_code", reason: "duplicate" }]);
      throw error;
    }
  }
}
