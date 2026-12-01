import { Module } from "@nestjs/common";
import { FulfillmentController } from "./fulfillment.controller";
import { WarehouseReturnsService } from "./warehouse-returns.service";
import { CarrierRecoveryService } from "./carrier-recovery.service";
import { FulfillmentService } from "./fulfillment.service";

@Module({
  controllers: [FulfillmentController],
  providers: [FulfillmentService, WarehouseReturnsService, CarrierRecoveryService],
  exports: [FulfillmentService, WarehouseReturnsService, CarrierRecoveryService],
})
export class FulfillmentModule {}
