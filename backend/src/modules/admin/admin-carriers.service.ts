import { Injectable } from "@nestjs/common";
import { DatabaseService } from "../../database/database.service";
import { apiError } from "../auth/api-error";

function project(row: { id: string; code: string; name: string; active: boolean; version: number; createdAt: Date; updatedAt: Date }) {
  return { id: row.id, code: row.code, name: row.name, active: row.active, version: row.version, created_at: row.createdAt.toISOString(), updated_at: row.updatedAt.toISOString() };
}
function unique(error: unknown) { return !!error && typeof error === "object" && "code" in error && (error as { code?: unknown }).code === "P2002"; }

@Injectable()
export class AdminCarriersService {
  constructor(private readonly db: DatabaseService) {}

  async list(query: { page: number; page_size: number; q?: string; active?: boolean }) {
    const where = { ...(query.active === undefined ? {} : { active: query.active }), ...(query.q ? { OR: [{ code: { contains: query.q, mode: "insensitive" as const } }, { name: { contains: query.q, mode: "insensitive" as const } }] } : {}) };
    const [rows, total] = await Promise.all([this.db.carrier.findMany({ where, orderBy: [{ code: "asc" }, { id: "asc" }], skip: (query.page - 1) * query.page_size, take: query.page_size }), this.db.carrier.count({ where })]);
    return { items: rows.map(project), pagination: { page: query.page, page_size: query.page_size, total_items: total, total_pages: Math.ceil(total / query.page_size) } };
  }

  async create(input: { code: string; name: string }, actorId: string) {
    try {
      return project(await this.db.$transaction(async (tx) => {
        const carrier = await tx.carrier.create({ data: { code: input.code, name: input.name, active: true, dailyLotLimit: null } });
        await tx.auditLog.create({ data: { actorId, action: "CARRIER_CREATED", entityType: "CARRIER", entityId: carrier.id, afterState: { code: carrier.code, name: carrier.name, active: carrier.active } } });
        return carrier;
      }));
    } catch (error) { if (unique(error)) throw apiError(409, "CARRIER_CODE_DUPLICATE", "Mã đối tác đã tồn tại."); throw error; }
  }

  async update(id: string, input: { name?: string; active?: boolean; expected_version: number }, actorId: string) {
    const existing = await this.db.carrier.findUnique({ where: { id } });
    if (!existing) throw apiError(404, "CARRIER_NOT_FOUND", "Không tìm thấy đối tác.");
    const result = await this.db.$transaction(async (tx) => {
      const changed = await tx.carrier.updateMany({ where: { id, version: input.expected_version }, data: { ...(input.name ? { name: input.name } : {}), ...(input.active === undefined ? {} : { active: input.active }), version: { increment: 1 } } });
      if (changed.count !== 1) throw apiError(409, "CONCURRENT_UPDATE", "Đối tác đã được cập nhật bởi phiên khác.");
      const carrier = await tx.carrier.findUniqueOrThrow({ where: { id } });
      await tx.auditLog.create({ data: { actorId, action: "CARRIER_UPDATED", entityType: "CARRIER", entityId: id, beforeState: { code: existing.code, name: existing.name, active: existing.active, version: existing.version }, afterState: { code: carrier.code, name: carrier.name, active: carrier.active, version: carrier.version } } });
      return carrier;
    });
    return project(result);
  }
}
