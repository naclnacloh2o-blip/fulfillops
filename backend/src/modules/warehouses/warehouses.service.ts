import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { CreateWarehouseDto } from './dto/create-warehouse.dto';
import { UpdateWarehouseDto } from './dto/update-warehouse.dto';

@Injectable()
export class WarehousesService {
  constructor(private db: DatabaseService) {}

  async create(dto: CreateWarehouseDto) {
    // Prisma dùng camelCase nên ta truy vấn bằng warehouseCode
    const existing = await this.db.warehouse.findUnique({
      where: { warehouseCode: dto.warehouse_code },
    });
    
    if (existing) {
      throw new ConflictException({
        code: 'WAREHOUSE_CODE_DUPLICATE',
        message: 'Mã kho đã tồn tại',
        details: [{ field: 'warehouse_code', reason: 'duplicate' }]
      });
    }

    return this.db.warehouse.create({
      data: {
        warehouseCode: dto.warehouse_code,
        name: dto.name,
        address: dto.address,
        active: true,
      },
    });
  }

  async findAll() {
    const items = await this.db.warehouse.findMany({
      orderBy: [{ warehouseCode: 'asc' }, { id: 'asc' }],
    });
    return { items };
  }

  async findOne(id: string) {
    const warehouse = await this.db.warehouse.findUnique({ where: { id } });
    if (!warehouse) {
      throw new NotFoundException({
        code: 'WAREHOUSE_NOT_FOUND',
        message: 'Không tìm thấy kho',
      });
    }
    return warehouse;
  }

  async update(id: string, dto: UpdateWarehouseDto) {
    await this.findOne(id);

    if (dto.warehouse_code) {
      const existing = await this.db.warehouse.findUnique({
        where: { warehouseCode: dto.warehouse_code },
      });
      if (existing && existing.id !== id) {
        throw new ConflictException({
          code: 'WAREHOUSE_CODE_DUPLICATE',
          message: 'Mã kho đã tồn tại',
          details: [{ field: 'warehouse_code', reason: 'duplicate' }]
        });
      }
    }

    const updateData: any = {};
    if (dto.warehouse_code !== undefined) updateData.warehouseCode = dto.warehouse_code;
    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.address !== undefined) updateData.address = dto.address;
    if (dto.active !== undefined) updateData.active = dto.active;

    return this.db.warehouse.update({
      where: { id },
      data: updateData,
    });
  }
}