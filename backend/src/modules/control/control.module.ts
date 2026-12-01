import { Module } from "@nestjs/common";
import { TransportModule } from "../transport/transport.module";
import { AlertsController } from "./alerts.controller";
import { AlertsService } from "./alerts.service";
import { DashboardController } from "./dashboard.controller";
import { DashboardService } from "./dashboard.service";
import { RecommendationsController } from "./recommendations.controller";
import { RecommendationsService } from "./recommendations.service";
import { ReturnsController } from "./returns.controller";
import { OrdersModule } from "../orders/orders.module";
import { CarrierRecoveryController } from "./carrier-recovery.controller";
import { FulfillmentModule } from "../fulfillment/fulfillment.module";

@Module({
  imports: [TransportModule, FulfillmentModule, OrdersModule],
  controllers: [
    AlertsController,
    DashboardController,
    RecommendationsController,
    ReturnsController,
    CarrierRecoveryController,
  ],
  providers: [
    AlertsService,
    DashboardService,
    RecommendationsService,
  ],
})
export class ControlModule {}
