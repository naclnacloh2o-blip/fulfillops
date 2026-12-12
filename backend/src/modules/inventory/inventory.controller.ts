import { Body, Controller, Get, Param, Put, Query, Req } from "@nestjs/common";
import { Authorized } from "../auth/auth.decorators";
import { AuthRequest } from "../auth/auth.types";
import { InventoryService } from "./inventory.service";
import { assertJsonContentType } from "./inventory.validation";

@Controller("warehouses/:warehouseId/inventory")
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get()
  @Authorized("COORDINATOR", "WAREHOUSE_STAFF")
  async listInventory(
    @Req() request: AuthRequest,
    @Param("warehouseId") warehouseId: string,
    @Query() query: Record<string, unknown>,
  ) {
    return this.inventoryService.listInventory(warehouseId, query, request.auth!.user);
  }

  @Get(":productId/movements")
  @Authorized("COORDINATOR")
  listMovements(
    @Param("warehouseId") warehouseId: string,
    @Param("productId") productId: string,
    @Query() query: Record<string, unknown>,
  ) {
    return this.inventoryService.listMovements(warehouseId, productId, query);
  }

  @Put(":productId")
  @Authorized("COORDINATOR")
  async setInventory(
    @Req() request: AuthRequest,
    @Param("warehouseId") warehouseId: string,
    @Param("productId") productId: string,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.inventoryService.setInventory(
      warehouseId,
      productId,
      body,
      request.auth!.user.id,
    );
  }
}
