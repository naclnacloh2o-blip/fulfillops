import { Controller, Get, Param, Query } from "@nestjs/common";
import { Authorized } from "../auth/auth.decorators";
import { DashboardService } from "./dashboard.service";

@Controller("control/dashboard")
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get()
  @Authorized("COORDINATOR")
  dashboard(@Query() query: Record<string, unknown>) {
    return this.dashboardService.dashboard(query);
  }

  @Get(":code/records")
  @Authorized("COORDINATOR")
  records(
    @Param("code") code: string,
    @Query() query: Record<string, unknown>,
  ) {
    return this.dashboardService.records(code, query);
  }
}
