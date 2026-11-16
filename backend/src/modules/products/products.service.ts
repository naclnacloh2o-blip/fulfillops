import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';

@Injectable()
export class ProductsService {
  constructor(private db: DatabaseService) {}

  async create(dto: CreateProductDto) {
    // 1. Kiểm tra mã sản phẩm đã tồn tại chưa (dùng productCode)
    const existing = await this.db.product.findUnique({
      where: { productCode: dto.product_code },
    });
    
    if (existing) {
      throw new ConflictException({
        code: 'PRODUCT_CODE_DUPLICATE',
        message: 'Mã sản phẩm đã tồn tại',
        details: [{ field: 'product_code', reason: 'duplicate' }]
      });
    }

    // 2. Tạo sản phẩm mới (map từ snake_case sang camelCase)
    const product = await this.db.product.create({
      data: {
        productCode: dto.product_code,
        name: dto.name,
        unit: dto.unit as any, 
        currentUnitPriceVnd: BigInt(dto.current_unit_price_vnd),
        unitWeightKg: dto.unit_weight_kg,
        active: true,
      },
    });

    // Ép kiểu BigInt thành String để tránh lỗi JSON khi trả kết quả về
    return {
      ...product,
      currentUnitPriceVnd: product.currentUnitPriceVnd ? product.currentUnitPriceVnd.toString() : null,
    };
  }

  async findAll() {
    const items = await this.db.product.findMany({
      orderBy: [{ productCode: 'asc' }, { id: 'asc' }],
    });
    
    return { 
      items: items.map(item => ({
        ...item,
        currentUnitPriceVnd: item.currentUnitPriceVnd ? item.currentUnitPriceVnd.toString() : null,
      }))
    };
  }

  async findOne(id: string) {
    const product = await this.db.product.findUnique({ where: { id } });
    if (!product) {
      throw new NotFoundException({
        code: 'PRODUCT_NOT_FOUND',
        message: 'Không tìm thấy sản phẩm',
      });
    }
    
    return {
      ...product,
      currentUnitPriceVnd: product.currentUnitPriceVnd ? product.currentUnitPriceVnd.toString() : null,
    };
  }

  async update(id: string, dto: UpdateProductDto) {
    await this.findOne(id); // Kiểm tra xem sản phẩm có tồn tại không

    // Nếu có yêu cầu đổi mã, kiểm tra xem mã mới có trùng với sản phẩm khác không
    if (dto.product_code) {
      const existing = await this.db.product.findUnique({
        where: { productCode: dto.product_code },
      });
      if (existing && existing.id !== id) {
        throw new ConflictException({
          code: 'PRODUCT_CODE_DUPLICATE',
          message: 'Mã sản phẩm đã tồn tại',
          details: [{ field: 'product_code', reason: 'duplicate' }]
        });
      }
    }

    // Khởi tạo object để map dữ liệu cập nhật
    const updateData: any = {};
    if (dto.product_code !== undefined) updateData.productCode = dto.product_code;
    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.unit !== undefined) updateData.unit = dto.unit;
    if (dto.unit_weight_kg !== undefined) updateData.unitWeightKg = dto.unit_weight_kg;
    if (dto.active !== undefined) updateData.active = dto.active;
    if (dto.current_unit_price_vnd !== undefined) {
      updateData.currentUnitPriceVnd = dto.current_unit_price_vnd ? BigInt(dto.current_unit_price_vnd) : null;
    }

    const updatedProduct = await this.db.product.update({
      where: { id },
      data: updateData,
    });

    return {
      ...updatedProduct,
      currentUnitPriceVnd: updatedProduct.currentUnitPriceVnd ? updatedProduct.currentUnitPriceVnd.toString() : null,
    };
  }
}