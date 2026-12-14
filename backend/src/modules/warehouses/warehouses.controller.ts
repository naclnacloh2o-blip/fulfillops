import { Body, Controller, Get, Param, Patch, Post, Query, Req } from "@nestjs/common";
import { Authorized } from "../auth/auth.decorators";
import { AuthRequest } from "../auth/auth.types";
import { assertJsonContentType } from "../orders/orders.validation";
import { WarehousesService } from "./warehouses.service";
import { validateWarehouseBody, validateWarehouseId, validateWarehouseListQuery } from "./warehouses.validation";

@Controller("warehouses")
export class WarehousesController {
  constructor(private readonly warehousesService: WarehousesService) {}
  @Authorized("COORDINATOR") @Post()
  create(@Req() request: AuthRequest, @Body() body: unknown) {
    assertJsonContentType(request.headers);
    return this.warehousesService.create(validateWarehouseBody(body, false), request.auth!.user.id);
  }
  @Authorized("COORDINATOR", "WAREHOUSE_STAFF") @Get()
  findAll(@Req() request: AuthRequest, @Query() query: Record<string, unknown>) { return this.warehousesService.findAll(validateWarehouseListQuery(query), request.auth!.user); }
  @Authorized("COORDINATOR", "WAREHOUSE_STAFF") @Get(":id")
  findOne(@Req() request: AuthRequest, @Param("id") id: string) { return this.warehousesService.findOne(validateWarehouseId(id), request.auth!.user); }
  @Authorized("COORDINATOR") @Patch(":id")
  update(@Req() request: AuthRequest, @Param("id") id: string, @Body() body: unknown) {
    assertJsonContentType(request.headers);
    return this.warehousesService.update(validateWarehouseId(id), validateWarehouseBody(body, true), request.auth!.user.id);
  }
}
