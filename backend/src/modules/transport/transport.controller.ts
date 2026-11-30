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
import { TransportService } from "./transport.service";

@Controller("transport")
export class TransportController {
  constructor(private readonly transport: TransportService) {}

  @Get("resources")
  @Authorized("COORDINATOR")
  resources() {
    return this.transport.resources();
  }

  @Post("vehicles")
  @Authorized("COORDINATOR")
  createVehicle(@Req() request: AuthRequest, @Body() body: unknown) {
    assertJsonContentType(request.headers);
    return this.transport.createVehicle(body, request.auth!.user.id);
  }

  @Patch("vehicles/:id")
  @Authorized("COORDINATOR")
  updateVehicle(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.transport.updateVehicle(id, body, request.auth!.user.id);
  }

  @Patch("drivers/:id")
  @Authorized("COORDINATOR")
  updateDriver(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.transport.updateDriver(id, body, request.auth!.user.id);
  }

  @Get("eligible-allocations")
  @Authorized("COORDINATOR")
  eligible(@Query() query: Record<string, unknown>) {
    return this.transport.eligibleAllocations(query);
  }

  @Get("trips")
  @Authorized("COORDINATOR", "DRIVER")
  listTrips(
    @Req() request: AuthRequest,
    @Query() query: Record<string, unknown>,
  ) {
    return this.transport.listTrips(
      request.auth!.user.role,
      request.auth!.user.id,
      query,
    );
  }

  @Get("trips/:id")
  @Authorized("COORDINATOR", "DRIVER")
  getTrip(@Req() request: AuthRequest, @Param("id") id: string) {
    return this.transport.getTrip(
      id,
      request.auth!.user.role,
      request.auth!.user.id,
    );
  }

  @Post("trips")
  @Authorized("COORDINATOR")
  createTrip(@Req() request: AuthRequest, @Body() body: unknown) {
    assertJsonContentType(request.headers);
    return this.transport.createTrip(body, request.auth!.user.id);
  }

  @Patch("trips/:id")
  @Authorized("COORDINATOR")
  updateTrip(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.transport.updateTrip(id, body, request.auth!.user.id);
  }

  @Post("trips/:id/ready")
  @Authorized("COORDINATOR")
  @HttpCode(200)
  ready(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.transport.readyTrip(id, body, request.auth!.user.id);
  }

  @Post("trips/:id/cancel")
  @Authorized("COORDINATOR")
  @HttpCode(200)
  cancel(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.transport.cancelTrip(id, body, request.auth!.user.id);
  }

  @Post("trips/:id/start")
  @Authorized("DRIVER")
  @HttpCode(200)
  start(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.transport.startTrip(id, body, request.auth!.user.id);
  }

  @Post("trips/:id/delivery-attempts")
  @Authorized("DRIVER")
  report(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Headers("idempotency-key") key: string | string[] | undefined,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.transport.reportDelivery(id, body, key, request.auth!.user.id);
  }

  @Post("trips/:id/complete")
  @Authorized("DRIVER")
  @HttpCode(200)
  complete(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.transport.completeTrip(id, body, request.auth!.user.id);
  }

  @Get("orders/:id/progress")
  @Authorized("COORDINATOR")
  progress(@Param("id") id: string) {
    return this.transport.orderProgress(id);
  }
}
