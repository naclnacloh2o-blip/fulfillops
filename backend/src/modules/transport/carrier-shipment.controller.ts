import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from "@nestjs/common";
import { Authorized } from "../auth/auth.decorators";
import type { AuthRequest } from "../auth/auth.types";
import { assertJsonContentType } from "../orders/orders.validation";
import { CarrierShipmentService } from "./carrier-shipment.service";

@Controller("carrier-demo")
export class CarrierShipmentController {
  constructor(private readonly shipments: CarrierShipmentService) {}

  @Get("eligible-allocations")
  @Authorized("COORDINATOR")
  eligibleAllocations(@Query() query: Record<string, unknown>) {
    return this.shipments.eligibleAllocations(query);
  }

  @Get("carriers/eligible")
  @Authorized("COORDINATOR")
  eligibleCarriers(@Query() query: Record<string, unknown>) {
    return this.shipments.eligibleCarriers(query);
  }

  @Get("shipments")
  @Authorized("COORDINATOR")
  listShipments(@Query() query: Record<string, unknown>) {
    return this.shipments.listShipments(query);
  }

  @Get("shipments/:id")
  @Authorized("COORDINATOR")
  getShipment(@Param("id") id: string) {
    return this.shipments.getShipment(id);
  }

  @Post("shipments")
  @Authorized("COORDINATOR")
  createShipment(
    @Req() request: AuthRequest,
    @Headers("idempotency-key") key: string | string[] | undefined,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.shipments.createShipment(body, key, request.auth!.user.id);
  }

  @Patch("shipments/:id")
  @Authorized("COORDINATOR")
  updateShipment(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.shipments.updateShipment(id, body, request.auth!.user.id);
  }

  @Post("shipments/:id/cancel")
  @Authorized("COORDINATOR")
  @HttpCode(200)
  cancelShipment(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.shipments.cancelShipment(id, body, request.auth!.user.id);
  }

  @Post("shipments/:id/handover")
  @Authorized("COORDINATOR")
  @HttpCode(200)
  handover(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.shipments.handover(id, body, request.auth!.user.id);
  }

  @Post("shipments/:id/handover-rejections")
  @Authorized("COORDINATOR")
  @HttpCode(200)
  rejectHandover(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.shipments.rejectHandover(id, body, request.auth!.user.id);
  }
}
