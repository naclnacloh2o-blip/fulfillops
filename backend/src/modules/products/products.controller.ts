import { Controller, Get, Post, Body } from '@nestjs/common';
import { ProductsService } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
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
}