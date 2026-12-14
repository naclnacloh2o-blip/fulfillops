import { Body, Controller, Get, Headers, Param, Post, Req } from "@nestjs/common";
import { Authorized } from "../auth/auth.decorators";
import type { AuthRequest } from "../auth/auth.types";
import { assertJsonContentType } from "../orders/orders.validation";
import { ReconciliationService } from "./reconciliation.service";

@Controller("reconciliation")
export class ReconciliationController {
  constructor(private readonly reconciliation: ReconciliationService) {}

  @Post("shipments/:id/results")
  @Authorized("COORDINATOR")
  recordResult(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Headers("idempotency-key") key: string | string[] | undefined,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.reconciliation.recordResult(id, body, key, request.auth!.user.id);
  }

  @Get("returns/eligible")
  @Authorized("WAREHOUSE_STAFF")
  eligibleReturns(@Req() request: AuthRequest) {
    return this.reconciliation.eligibleReturns(request.auth!.user.id);
  }

  @Post("returns")
  @Authorized("WAREHOUSE_STAFF")
  recordReturn(
    @Req() request: AuthRequest,
    @Headers("idempotency-key") key: string | string[] | undefined,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.reconciliation.recordReturn(body, key, request.auth!.user.id);
  }

  @Get("orders/:id")
  @Authorized("COORDINATOR")
  order(@Param("id") id: string) {
    return this.reconciliation.order(id);
  }

  @Post("orders/:id/supplements")
  @Authorized("COORDINATOR")
  supplement(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.reconciliation.supplement(id, body, request.auth!.user.id);
  }

  @Post("orders/:id/supplements/:allocationId/cancel")
  @Authorized("COORDINATOR")
  cancelSupplement(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Param("allocationId") allocationId: string,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.reconciliation.cancelSupplement(id, allocationId, body, request.auth!.user.id);
  }

  @Post("orders/:id/close-short")
  @Authorized("COORDINATOR")
  closeShort(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.reconciliation.closeShort(id, body, request.auth!.user.id);
  }
}
