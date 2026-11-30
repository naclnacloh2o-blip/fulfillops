import {
  Body,
  Controller,
  Get,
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
import { AlertsService } from "./alerts.service";
import { alertUuid } from "./alerts.validation";

@Controller("control/alerts")
export class AlertsController {
  constructor(private readonly alerts: AlertsService) {}

  @Post("evaluate")
  @Authorized("COORDINATOR")
  @HttpCode(200)
  evaluate(@Req() request: AuthRequest, @Body() body: unknown) {
    assertJsonContentType(request.headers);
    return this.alerts.evaluate(body, request.auth!.user.id);
  }

  @Get()
  @Authorized("COORDINATOR")
  list(@Query() query: Record<string, unknown>) {
    return this.alerts.list(query);
  }

  @Patch(":id")
  @Authorized("COORDINATOR")
  transition(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.alerts.transition(alertUuid(id), body, request.auth!.user.id);
  }
}
