import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { UpdateInventoryDto } from './dto/update-inventory.dto';

@Injectable()
export class InventoryService {
  constructor(private db: DatabaseService) {}

  // Lấy toàn bộ danh sách tồn kho (sắp xếp theo ID do không có cột Code trực tiếp)
  async findAll() {
    const items = await this.db.inventory.findMany({
      orderBy: [{ warehouseId: 'asc' }, { productId: 'asc' }],
    });
    return { items };
  }

  // Kiểm tra tồn kho cụ thể (Xử lý luật UNKNOWN vs 0)
  async checkStock(productCode: string, warehouseCode: string) {
    // 1. Tìm ID của product và warehouse từ mã code truyền vào
    const product = await this.db.product.findUnique({ where: { productCode } });
    const warehouse = await this.db.warehouse.findUnique({ where: { warehouseCode } });

    if (!product || !warehouse) {
      return { 
        status: 'UNKNOWN', 
        quantity: null, 
        message: 'Mã Sản phẩm hoặc Mã Kho không tồn tại' 
      };
    }

    // 2. Tìm bản ghi Inventory theo ID
    const stock = await this.db.inventory.findFirst({
      where: { productId: product.id, warehouseId: warehouse.id }
    });

    if (!stock) {
      return { 
        status: 'UNKNOWN', 
        quantity: null, 
        message: 'Sản phẩm chưa từng được khởi tạo tại kho này' 
      };
    }

    return { 
      status: 'EXISTS', 
      quantity: stock.quantity,
      updatedAt: stock.updatedAt 
    };
  }

  // Cập nhật tồn kho (Tạo mới nếu chưa có bản ghi, cập nhật nếu đã có)
  async updateStock(dto: UpdateInventoryDto) {
    // 1. Kiểm tra xem Product và Warehouse có tồn tại thật không
    const product = await this.db.product.findUnique({ where: { productCode: dto.product_code } });
    const warehouse = await this.db.warehouse.findUnique({ where: { warehouseCode: dto.warehouse_code } });

    if (!product || !warehouse) {
      throw new NotFoundException('Mã Sản phẩm hoặc Mã Kho không tồn tại trong hệ thống');
    }

    // 2. Tìm bản ghi Inventory dựa trên ID
    const existing = await this.db.inventory.findFirst({
      where: { productId: product.id, warehouseId: warehouse.id }
    });

    // 3. Cập nhật (nếu có) hoặc Tạo mới (nếu UNKNOWN)
    if (existing) {
      return this.db.inventory.update({
        where: { id: existing.id },
        data: { quantity: dto.quantity },
      });
    } else {
      return this.db.inventory.create({
        data: {
          productId: product.id,
          warehouseId: warehouse.id,
          quantity: dto.quantity,
        },
      });
    }
  }
}