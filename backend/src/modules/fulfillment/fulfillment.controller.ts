import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from "@nestjs/common";
import { Authorized } from "../auth/auth.decorators";
import type { AuthRequest } from "../auth/auth.types";
import { assertJsonContentType } from "../orders/orders.validation";
import { FulfillmentService } from "./fulfillment.service";

@Controller("fulfillment")
export class FulfillmentController {
  constructor(private readonly fulfillment: FulfillmentService) {}

  @Get("staff")
  @Authorized("COORDINATOR")
  listStaff(@Query() query: Record<string, unknown>) {
    return this.fulfillment.listStaff(query);
  }

  @Patch("staff/:id")
  @Authorized("COORDINATOR")
  assignStaff(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.fulfillment.assignStaff(id, body, request.auth!.user.id);
  }

  @Get()
  @Authorized("COORDINATOR", "WAREHOUSE_STAFF")
  list(@Req() request: AuthRequest, @Query() query: Record<string, unknown>) {
    return this.fulfillment.listFulfillment(
      request.auth!.user.role,
      request.auth!.user.id,
      query,
    );
  }

  @Post("orders/:id/approve")
  @Authorized("COORDINATOR")
  approve(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.fulfillment.approveOrder(id, body, request.auth!.user.id);
  }

  @Patch("tasks/:id")
  @Authorized("COORDINATOR", "WAREHOUSE_STAFF")
  updateTask(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.fulfillment.updateTask(
      id,
      body,
      request.auth!.user.id,
      request.auth!.user.role,
    );
  }

  @Post("tasks/:id/reassign")
  @Authorized("COORDINATOR")
  reassignTask(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.fulfillment.reassignTask(id, body, request.auth!.user.id);
  }
}
