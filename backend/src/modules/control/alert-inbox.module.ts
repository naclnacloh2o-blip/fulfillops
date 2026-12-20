import { Module } from "@nestjs/common";
import { AlertsService } from "./alerts.service";
import { AlertInboxController } from "./alert-inbox.controller";

@Module({
  controllers: [AlertInboxController],
  providers: [AlertsService],
})
export class AlertInboxModule {}
