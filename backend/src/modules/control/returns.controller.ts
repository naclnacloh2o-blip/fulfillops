import { Body, Controller, Get, Headers, Post, Req } from "@nestjs/common";
import { Authorized } from "../auth/auth.decorators";
import type { AuthRequest } from "../auth/auth.types";
import { assertJsonContentType } from "../orders/orders.validation";
import { WarehouseReturnsService } from "../fulfillment/warehouse-returns.service";

@Controller("control/returns")
export class ReturnsController {
  constructor(private readonly returns: WarehouseReturnsService) {}

  @Get("eligible")
  @Authorized("WAREHOUSE_STAFF")
  eligible(@Req() request: AuthRequest) {
    return this.returns.eligible(request.auth!.user.id);
  }

  @Post()
  @Authorized("WAREHOUSE_STAFF")
  confirm(
    @Req() request: AuthRequest,
    @Headers("idempotency-key") key: string | string[] | undefined,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.returns.confirm(body, key, request.auth!.user.id);
  }
}
