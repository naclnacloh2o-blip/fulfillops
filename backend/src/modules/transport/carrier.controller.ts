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
import { CarrierService } from "./carrier.service";

@Controller("admin/carriers")
export class CarrierAdminController {
  constructor(private readonly carriers: CarrierService) {}

  @Get()
  @Authorized("ADMIN")
  list(@Query() query: Record<string, unknown>) {
    return this.carriers.listCarriers(query);
  }

  @Post()
  @Authorized("ADMIN")
  create(@Req() request: AuthRequest, @Body() body: unknown) {
    assertJsonContentType(request.headers);
    return this.carriers.createCarrier(body, request.auth!.user.id);
  }

  @Get(":id")
  @Authorized("ADMIN")
  get(@Param("id") id: string) {
    return this.carriers.getCarrier(id);
  }

  @Patch(":id")
  @Authorized("ADMIN")
  update(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.carriers.updateCarrier(id, body, request.auth!.user.id);
  }
}

@Controller("carrier-demo")
export class CarrierDemoController {
  constructor(private readonly carriers: CarrierService) {}

  @Get("eligible-allocations")
  @Authorized("COORDINATOR")
  allocations(@Query() query: Record<string, unknown>) {
    return this.carriers.eligibleAllocations(query);
  }

  @Post("allocations/:id/recall")
  @Authorized("COORDINATOR")
  @HttpCode(200)
  requestRecall(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Headers("idempotency-key") key: string | string[] | undefined,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.carriers.requestRecall(id, body, key, request.auth!.user.id);
  }

  @Get("carriers/eligible")
  @Authorized("COORDINATOR")
  eligibleCarriers(@Query() query: Record<string, unknown>) {
    return this.carriers.eligibleCarriers(query);
  }

  @Get("shipments")
  @Authorized("COORDINATOR")
  list(@Query() query: Record<string, unknown>) {
    return this.carriers.listShipments(query);
  }

  @Get("shipments/:id")
  @Authorized("COORDINATOR")
  get(@Param("id") id: string) {
    return this.carriers.getShipment(id);
  }

  @Post("shipments")
  @Authorized("COORDINATOR")
  create(
    @Req() request: AuthRequest,
    @Headers("idempotency-key") key: string | string[] | undefined,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.carriers.createShipment(body, key, request.auth!.user.id);
  }

  @Patch("shipments/:id")
  @Authorized("COORDINATOR")
  update(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.carriers.updateShipment(id, body, request.auth!.user.id);
  }

  @Post("shipments/:id/cancel")
  @Authorized("COORDINATOR")
  @HttpCode(200)
  cancel(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.carriers.cancelShipment(id, body, request.auth!.user.id);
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
    return this.carriers.handover(id, body, request.auth!.user.id);
  }

  @Post("shipments/:id/handover-rejections")
  @Authorized("COORDINATOR")
  @HttpCode(200)
  reject(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.carriers.rejectHandover(id, body, request.auth!.user.id);
  }

  @Post("shipments/:id/simulator/result")
  @Authorized("COORDINATOR")
  simulate(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Headers("idempotency-key") key: string | string[] | undefined,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.carriers.simulate(id, body, key, request.auth!.user.id);
  }

  @Post("shipments/:id/simulator/return-expected")
  @Authorized("COORDINATOR")
  signalReturn(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Headers("idempotency-key") key: string | string[] | undefined,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.carriers.signalReturnExpected(
      id,
      body,
      key,
      request.auth!.user.id,
    );
  }
}
