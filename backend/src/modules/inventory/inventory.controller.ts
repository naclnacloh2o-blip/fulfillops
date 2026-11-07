import { Controller, Get, Post, Body, Query } from '@nestjs/common';
import { InventoryService } from './inventory.service';
import { UpdateInventoryDto } from './dto/update-inventory.dto';
import { Authorized } from '../auth/auth.decorators';

@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  // Lấy toàn bộ tồn kho (GET /api/inventory)
  @Authorized('COORDINATOR', 'WAREHOUSE_STAFF')
  @Get()
  async findAll() {
    return this.inventoryService.findAll();
  }

  // Kiểm tra tồn kho 1 mặt hàng (GET /api/inventory/check?productCode=...&warehouseCode=...)
  @Authorized('COORDINATOR', 'WAREHOUSE_STAFF')
  @Get('check')
  async checkStock(
    @Query('productCode') productCode: string,
    @Query('warehouseCode') warehouseCode: string,
  ) {
    return this.inventoryService.checkStock(productCode, warehouseCode);
  }

  // Cập nhật số lượng tồn kho (POST /api/inventory/update)
  @Authorized('COORDINATOR')
  @Post('update')
  async updateStock(@Body() dto: UpdateInventoryDto) {
    return this.inventoryService.updateStock(dto);
  }
}