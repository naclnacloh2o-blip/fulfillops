import { Body, Controller, Get, Param, Patch, Post, Query, Req } from "@nestjs/common";
import { Authorized } from "../auth/auth.decorators";
import { AuthRequest } from "../auth/auth.types";
import { assertJsonContentType } from "../orders/orders.validation";
import { ProductsService } from "./products.service";
import { validateProductBody, validateProductId, validateProductListQuery } from "./products.validation";

@Controller("products")
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Authorized("COORDINATOR") @Post()
  create(@Req() request: AuthRequest, @Body() body: unknown) {
    assertJsonContentType(request.headers);
    return this.productsService.create(validateProductBody(body, false), request.auth!.user.id);
  }

  @Authorized("COORDINATOR", "WAREHOUSE_STAFF") @Get()
  findAll(@Req() request: AuthRequest, @Query() query: Record<string, unknown>) {
    return this.productsService.findAll(validateProductListQuery(query), request.auth!.user.role === "COORDINATOR");
  }

  @Authorized("COORDINATOR", "WAREHOUSE_STAFF") @Get(":id")
  findOne(@Req() request: AuthRequest, @Param("id") id: string) {
    return this.productsService.findOne(validateProductId(id), request.auth!.user.role === "COORDINATOR");
  }

  @Authorized("COORDINATOR") @Patch(":id")
  update(@Req() request: AuthRequest, @Param("id") id: string, @Body() body: unknown) {
    assertJsonContentType(request.headers);
    return this.productsService.update(validateProductId(id), validateProductBody(body, true), request.auth!.user.id);
  }
}
