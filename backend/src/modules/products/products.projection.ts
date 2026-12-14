export function projectProduct(product: any, includePrice = true) {
  return {
    id: product.id,
    product_code: product.productCode,
    name: product.name,
    unit: product.unit,
    ...(includePrice ? { current_unit_price_vnd: product.currentUnitPriceVnd.toString() } : {}),
    unit_weight_kg: product.unitWeightKg === null ? null : product.unitWeightKg.toString(),
    active: product.active,
    created_at: product.createdAt.toISOString(),
    updated_at: product.updatedAt.toISOString(),
  };
}
