import {
  Body,
  Controller,
  Headers,
  HttpCode,
  Param,
  Post,
  Req,
} from "@nestjs/common";
import { Authorized } from "../auth/auth.decorators";
import { AuthRequest } from "../auth/auth.types";
import { CarrierRecoveryService } from "../fulfillment/carrier-recovery.service";
import { CarrierOrdersService } from "../orders/carrier-orders.service";
import { assertJsonContentType } from "../orders/orders.validation";

@Controller("control")
@Authorized("COORDINATOR")
export class CarrierRecoveryController {
  constructor(
    private readonly recovery: CarrierRecoveryService,
    private readonly orders: CarrierOrdersService,
  ) {}

  @Post("carrier-retries")
  approve(
    @Req() req: AuthRequest,
    @Headers("idempotency-key") key: string,
    @Body() body: unknown,
  ) {
    assertJsonContentType(req.headers);
    return this.recovery.approve(body, key, req.auth!.user.id);
  }

  @Post("carrier-retries/:id/cancel")
  @HttpCode(200)
  cancel(
    @Req() req: AuthRequest,
    @Param("id") id: string,
    @Headers("idempotency-key") key: string,
    @Body() body: unknown,
  ) {
    assertJsonContentType(req.headers);
    return this.recovery.cancel(id, body, key, req.auth!.user.id);
  }

  @Post("orders/:id/close-short")
  @HttpCode(200)
  closeShort(
    @Req() req: AuthRequest,
    @Param("id") id: string,
    @Headers("idempotency-key") key: string,
    @Body() body: unknown,
  ) {
    assertJsonContentType(req.headers);
    return this.orders.closeShort(id, body, key, req.auth!.user.id);
  }
}
