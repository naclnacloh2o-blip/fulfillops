import { Injectable, ConflictException } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';

@Injectable()
export class ProductsService {
  constructor(private db: DatabaseService) {}

  async create(dto: CreateProductDto) {
    // Kiểm tra mã sản phẩm đã tồn tại chưa
    const existing = await this.db.product.findUnique({
      where: { product_code: dto.product_code },
    });
    
    if (existing) {
      throw new ConflictException({
        code: 'PRODUCT_CODE_DUPLICATE',
        message: 'Mã sản phẩm đã tồn tại',
        details: [{ field: 'product_code', reason: 'duplicate' }]
      });
    }

    return this.db.product.create({
      data: {
        product_code: dto.product_code,
        name: dto.name,
        unit: dto.unit as any, 
        current_unit_price_vnd: dto.current_unit_price_vnd,
        unit_weight_kg: dto.unit_weight_kg,
        active: true,
      },
    });
  }

  async findAll() {
    const items = await this.db.product.findMany({
      orderBy: [{ product_code: 'asc' }, { id: 'asc' }],
    });
    return { items };
  }
  async findOne(id: string) {
    const product = await this.db.product.findUnique({ where: { id } });
    if (!product) {
      throw new NotFoundException({
        code: 'PRODUCT_NOT_FOUND',
        message: 'Không tìm thấy sản phẩm',
      });
    }
    return product;
  }

  async update(id: string, dto: UpdateProductDto) {
    await this.findOne(id); // Kiểm tra xem sản phẩm có tồn tại không

    // Nếu có yêu cầu đổi mã sản phẩm, phải kiểm tra xem mã mới có bị trùng không
    if (dto.product_code) {
      const existing = await this.db.product.findUnique({
        where: { product_code: dto.product_code },
      });
      if (existing && existing.id !== id) {
        throw new ConflictException({
          code: 'PRODUCT_CODE_DUPLICATE',
          message: 'Mã sản phẩm đã tồn tại',
          details: [{ field: 'product_code', reason: 'duplicate' }]
        });
      }
    }

    return this.db.product.update({
      where: { id },
      data: dto as any,
    });
  }
}