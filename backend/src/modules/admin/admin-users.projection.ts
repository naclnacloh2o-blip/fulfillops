import type { WarehouseTaskStatus } from "../../generated/prisma/client";

const ACTIVE_TASK_STATUSES: WarehouseTaskStatus[] = [
  "ASSIGNED",
  "IN_PROGRESS",
  "READY",
  "BLOCKED",
];

export const ADMIN_USER_INCLUDE = {
  warehouse: { select: { warehouseCode: true } },
  _count: {
    select: {
      fulfillmentTasks: { where: { status: { in: ACTIVE_TASK_STATUSES } } },
    },
  },
} as const;

export function projectAdminUser(row: {
  id: string;
  username: string;
  fullName: string | null;
  role: string;
  warehouseId: string | null;
  active: boolean;
  lastLoginAt: Date | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
  warehouse: { warehouseCode: string } | null;
  _count: { fulfillmentTasks: number };
}) {
  return {
    id: row.id,
    username: row.username,
    full_name: row.fullName,
    role: row.role,
    warehouse_id: row.warehouseId,
    warehouse_code: row.warehouse?.warehouseCode ?? null,
    active: row.active,
    last_login_at: row.lastLoginAt?.toISOString() ?? null,
    active_nonterminal_task_count: row._count.fulfillmentTasks,
    version: row.version,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
  };
}

export const ACTIVE_WAREHOUSE_TASK_STATUSES = ACTIVE_TASK_STATUSES;
