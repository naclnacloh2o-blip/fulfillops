import { Body, Controller, Get, Param, Put, Query, Req } from "@nestjs/common";
import { IncomingMessage } from "node:http";
import { Authorized } from "../auth/auth.decorators";
import { InventoryService } from "./inventory.service";
import { assertJsonContentType } from "./inventory.validation";

@Controller("warehouses/:warehouseId/inventory")
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get()
  @Authorized("COORDINATOR", "WAREHOUSE_STAFF")
  async listInventory(
    @Param("warehouseId") warehouseId: string,
    @Query() query: Record<string, unknown>,
  ) {
    return this.inventoryService.listInventory(warehouseId, query);
  }

  @Put(":productId")
  @Authorized("COORDINATOR")
  async setInventory(
    @Req() request: IncomingMessage,
    @Param("warehouseId") warehouseId: string,
    @Param("productId") productId: string,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.inventoryService.setInventory(warehouseId, productId, body);
  }
}
