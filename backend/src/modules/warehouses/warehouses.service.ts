import { Injectable } from "@nestjs/common";
import { DatabaseService } from "../../database/database.service";
import { apiError } from "../auth/api-error";
import { projectWarehouse } from "./warehouses.projection";
import { WarehouseListQuery, WarehouseWriteInput } from "./warehouses.validation";

function isUniqueError(error: unknown): boolean { return error !== null && typeof error === "object" && "code" in error && (error as { code?: unknown }).code === "P2002"; }

@Injectable()
export class WarehousesService {
  constructor(private db: DatabaseService) {}

  async create(dto: WarehouseWriteInput) {
    try {
      return projectWarehouse(await this.db.warehouse.create({ data: { warehouseCode: dto.warehouse_code!, name: dto.name!, address: dto.address!, active: true } }));
    } catch (error) {
      if (isUniqueError(error)) throw apiError(409, "WAREHOUSE_CODE_DUPLICATE", "Mã kho đã tồn tại.", [{ field: "warehouse_code", reason: "duplicate" }]);
      throw error;
    }
  }
  async findAll(query: WarehouseListQuery) {
    const where = {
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
  async findOne(id: string) {
    const warehouse = await this.db.warehouse.findUnique({ where: { id } });
    if (!warehouse) throw apiError(404, "WAREHOUSE_NOT_FOUND", "Không tìm thấy kho.");
    return projectWarehouse(warehouse);
  }
  async update(id: string, dto: WarehouseWriteInput) {
    const existing = await this.db.warehouse.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw apiError(404, "WAREHOUSE_NOT_FOUND", "Không tìm thấy kho.");
    const data: any = {};
    if (dto.warehouse_code !== undefined) data.warehouseCode = dto.warehouse_code;
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.address !== undefined) data.address = dto.address;
    if (dto.active !== undefined) data.active = dto.active;
    try { return projectWarehouse(await this.db.warehouse.update({ where: { id }, data })); }
    catch (error) {
      if (isUniqueError(error)) throw apiError(409, "WAREHOUSE_CODE_DUPLICATE", "Mã kho đã tồn tại.", [{ field: "warehouse_code", reason: "duplicate" }]);
      throw error;
    }
  }
}
