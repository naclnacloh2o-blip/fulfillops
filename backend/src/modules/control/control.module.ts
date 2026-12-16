import { Module } from "@nestjs/common";
import { TransportModule } from "../transport/transport.module";
import { AlertsController } from "./alerts.controller";
import { AlertsService } from "./alerts.service";
import { NotificationsController } from "./notifications.controller";
import { NotificationsService } from "./notifications.service";
import { DashboardController } from "./dashboard.controller";
import { DashboardService } from "./dashboard.service";
import { RecommendationsController } from "./recommendations.controller";
import { RecommendationsService } from "./recommendations.service";
import { ReturnsController } from "./returns.controller";
import { ReturnsService } from "./returns.service";

@Module({
  imports: [TransportModule],
  controllers: [
    AlertsController,
    NotificationsController,
    DashboardController,
    RecommendationsController,
    ReturnsController,
  ],
  providers: [
    AlertsService,
    NotificationsService,
    DashboardService,
    RecommendationsService,
    ReturnsService,
  ],
})
export class ControlModule {}
