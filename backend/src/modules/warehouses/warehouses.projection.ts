export function projectWarehouse(warehouse: any) {
  return {
    id: warehouse.id,
    warehouse_code: warehouse.warehouseCode,
    name: warehouse.name,
    address: warehouse.address,
    active: warehouse.active,
    created_at: warehouse.createdAt.toISOString(),
    updated_at: warehouse.updatedAt.toISOString(),
  };
}
