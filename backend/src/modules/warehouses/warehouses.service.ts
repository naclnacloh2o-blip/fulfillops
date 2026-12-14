import { Injectable } from "@nestjs/common";
import { DatabaseService } from "../../database/database.service";
import { Prisma } from "../../generated/prisma/client";
import { apiError } from "../auth/api-error";
import { projectWarehouse } from "./warehouses.projection";
import { WarehouseListQuery, WarehouseWriteInput } from "./warehouses.validation";

function isUniqueError(error: unknown): boolean { return error !== null && typeof error === "object" && "code" in error && (error as { code?: unknown }).code === "P2002"; }

@Injectable()
export class WarehousesService {
  constructor(private db: DatabaseService) {}

  async create(dto: WarehouseWriteInput, actorId?: string) {
    try {
      const created = await this.db.$transaction(async (tx) => {
        const warehouse = await tx.warehouse.create({ data: { warehouseCode: dto.warehouse_code!, name: dto.name!, address: dto.address!, active: true } });
        if (actorId) await tx.auditLog.create({ data: { actorId, action: "WAREHOUSE_CREATED", entityType: "WAREHOUSE", entityId: warehouse.id, afterState: { warehouse_code: warehouse.warehouseCode, name: warehouse.name, address: warehouse.address, active: warehouse.active } } });
        return warehouse;
      });
      return projectWarehouse(created);
    } catch (error) {
      if (isUniqueError(error)) throw apiError(409, "WAREHOUSE_CODE_DUPLICATE", "Mã kho đã tồn tại.", [{ field: "warehouse_code", reason: "duplicate" }]);
      throw error;
    }
  }
  async findAll(query: WarehouseListQuery, actor?: { id: string; role: string }) {
    let scopedWarehouseId: string | undefined;
    if (actor?.role === "WAREHOUSE_STAFF") {
      const staff = await this.db.user.findUnique({ where: { id: actor.id }, select: { warehouseId: true } });
      if (!staff?.warehouseId) throw apiError(403, "WAREHOUSE_SCOPE_FORBIDDEN", "Nhân viên chưa được phân công kho.");
      scopedWarehouseId = staff.warehouseId;
    }
    const where = {
      ...(scopedWarehouseId ? { id: scopedWarehouseId } : {}),
      ...(query.active !== undefined ? { active: query.active } : {}),
      ...(query.q ? { OR: [
        { warehouseCode: { contains: query.q, mode: "insensitive" as const } },
        { name: { contains: query.q, mode: "insensitive" as const } },
        { address: { contains: query.q, mode: "insensitive" as const } },
      ] } : {}),
    };
    const [items, total] = await Promise.all([
      this.db.warehouse.findMany({ where, orderBy: [{ warehouseCode: "asc" }, { id: "asc" }], skip: (query.page - 1) * query.page_size, take: query.page_size }),
      this.db.warehouse.count({ where }),
    ]);
    return { items: items.map(projectWarehouse), pagination: { page: query.page, page_size: query.page_size, total_items: total, total_pages: Math.ceil(total / query.page_size) } };
  }
  async findOne(id: string, actor?: { id: string; role: string }) {
    if (actor?.role === "WAREHOUSE_STAFF") {
      const staff = await this.db.user.findUnique({ where: { id: actor.id }, select: { warehouseId: true } });
      if (!staff?.warehouseId || staff.warehouseId !== id) throw apiError(403, "WAREHOUSE_SCOPE_FORBIDDEN", "Bạn chỉ được xem kho được phân công.");
    }
    const warehouse = await this.db.warehouse.findUnique({ where: { id } });
    if (!warehouse) throw apiError(404, "WAREHOUSE_NOT_FOUND", "Không tìm thấy kho.");
    return projectWarehouse(warehouse);
  }
  async update(id: string, dto: WarehouseWriteInput, actorId?: string) {
    const data: Prisma.WarehouseUncheckedUpdateInput = {};
    if (dto.warehouse_code !== undefined) data.warehouseCode = dto.warehouse_code;
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.address !== undefined) data.address = dto.address;
    if (dto.active !== undefined) data.active = dto.active;
    try {
      const updated = await this.db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM warehouses WHERE id = ${id}::uuid FOR UPDATE`;
        const existing = await tx.warehouse.findUnique({ where: { id } });
        if (!existing) throw apiError(404, "WAREHOUSE_NOT_FOUND", "Không tìm thấy kho.");
        const deactivates = dto.active === false && existing.active;
        if (deactivates) {
          const [inventory, openAllocations] = await Promise.all([
            tx.inventory.aggregate({ where: { warehouseId: id }, _sum: { quantity: true, reservedQuantity: true } }),
            tx.allocation.count({ where: { warehouseId: id, status: { in: ["HELD", "ISSUED"] } } }),
          ]);
          const hasOpenWork = (inventory._sum.quantity ?? 0) > 0 || (inventory._sum.reservedQuantity ?? 0) > 0 || openAllocations > 0;
          if (hasOpenWork && dto.acknowledge_warnings !== true) throw apiError(409, "CATALOG_CONFIRMATION_REQUIRED", "Kho còn tồn hoặc nghiệp vụ đang xử lý. Cần xác nhận cảnh báo trước khi ngừng hoạt động.", [{ field: "acknowledge_warnings", reason: "deactivate_with_stock_or_open_work" }]);
        }
        const warehouse = await tx.warehouse.update({ where: { id }, data });
        if (actorId) await tx.auditLog.create({ data: { actorId, action: "WAREHOUSE_UPDATED", entityType: "WAREHOUSE", entityId: id, beforeState: { warehouse_code: existing.warehouseCode, name: existing.name, address: existing.address, active: existing.active }, afterState: { warehouse_code: warehouse.warehouseCode, name: warehouse.name, address: warehouse.address, active: warehouse.active }, reason: deactivates ? "Xác nhận ngừng hoạt động danh mục" : null } });
        return warehouse;
      });
      return projectWarehouse(updated);
    }
    catch (error) {
      if (isUniqueError(error)) throw apiError(409, "WAREHOUSE_CODE_DUPLICATE", "Mã kho đã tồn tại.", [{ field: "warehouse_code", reason: "duplicate" }]);
      throw error;
    }
  }
}
