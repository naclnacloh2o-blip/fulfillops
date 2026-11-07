import { Controller, Get, Post, Body, Patch, Param, ParseUUIDPipe } from '@nestjs/common';import { ProductsService } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { Authorized } from '../auth/auth.decorators';

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  // POST /api/products - Chỉ Coordinator được phép tạo
  @Authorized('COORDINATOR')
  @Post()
  async create(@Body() dto: CreateProductDto) {
    return this.productsService.create(dto);
  }

  // GET /api/products - Coordinator và Warehouse Staff được xem
  @Authorized('COORDINATOR', 'WAREHOUSE_STAFF')
  @Get()
  async findAll() {
    return this.productsService.findAll();
  }
  // Lấy chi tiết - Coordinator và Warehouse Staff được xem
  @Authorized('COORDINATOR', 'WAREHOUSE_STAFF')
  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.productsService.findOne(id);
  }

  // Cập nhật - Chỉ Coordinator được phép sửa
  @Authorized('COORDINATOR')
  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProductDto,
  ) {
    return this.productsService.update(id, dto);
  }
}