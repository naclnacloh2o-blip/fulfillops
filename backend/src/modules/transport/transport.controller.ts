import { Controller, Get, Param, Query, Req } from "@nestjs/common";
import { Authorized } from "../auth/auth.decorators";
import type { AuthRequest } from "../auth/auth.types";
import { TransportService } from "./transport.service";

@Controller("transport")
export class TransportController {
  constructor(private readonly transport: TransportService) {}

  @Get("trips")
  @Authorized("COORDINATOR")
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
  @Authorized("COORDINATOR")
  getTrip(@Req() request: AuthRequest, @Param("id") id: string) {
    return this.transport.getTrip(
      id,
      request.auth!.user.role,
      request.auth!.user.id,
    );
  }

  @Get("orders/:id/progress")
  @Authorized("COORDINATOR")
  progress(@Param("id") id: string) {
    return this.transport.orderProgress(id);
  }
}
