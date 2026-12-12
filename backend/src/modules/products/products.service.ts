import { Injectable } from "@nestjs/common";
import { DatabaseService } from "../../database/database.service";
import { apiError } from "../auth/api-error";
import { projectProduct } from "./products.projection";
import { ProductListQuery, ProductWriteInput } from "./products.validation";

function isUniqueError(error: unknown): boolean {
  return error !== null && typeof error === "object" && "code" in error && (error as { code?: unknown }).code === "P2002";
}

@Injectable()
export class ProductsService {
  constructor(private db: DatabaseService) {}

  async create(dto: ProductWriteInput) {
    try {
      const product = await this.db.product.create({ data: {
        productCode: dto.product_code!, name: dto.name!, unit: dto.unit as any,
        currentUnitPriceVnd: BigInt(dto.current_unit_price_vnd!), unitWeightKg: dto.unit_weight_kg, active: true,
      } });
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

  async update(id: string, dto: ProductWriteInput) {
    const existing = await this.db.product.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw apiError(404, "PRODUCT_NOT_FOUND", "Không tìm thấy sản phẩm.");
    const data: any = {};
    if (dto.product_code !== undefined) data.productCode = dto.product_code;
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.unit !== undefined) data.unit = dto.unit;
    if (dto.unit_weight_kg !== undefined) data.unitWeightKg = dto.unit_weight_kg;
    if (dto.active !== undefined) data.active = dto.active;
    if (dto.current_unit_price_vnd !== undefined) data.currentUnitPriceVnd = BigInt(dto.current_unit_price_vnd);
    try {
      return projectProduct(await this.db.product.update({ where: { id }, data }));
    } catch (error) {
      if (isUniqueError(error)) throw apiError(409, "PRODUCT_CODE_DUPLICATE", "Mã sản phẩm đã tồn tại.", [{ field: "product_code", reason: "duplicate" }]);
      throw error;
    }
  }
}
