import { Controller, Get, Query } from "@nestjs/common";
import { Authorized } from "../auth/auth.decorators";
import { AlertsService } from "./alerts.service";

@Controller("control/alerts")
export class AlertInboxController {
  constructor(private readonly alerts: AlertsService) {}

  @Get()
  @Authorized("COORDINATOR")
  list(@Query() query: Record<string, unknown>) {
    return this.alerts.list(query);
  }
}
