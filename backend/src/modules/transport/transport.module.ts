import { Module } from "@nestjs/common";
import { CarrierShipmentController } from "./carrier-shipment.controller";
import { CarrierShipmentService } from "./carrier-shipment.service";
import { TransportController } from "./transport.controller";
import { TransportService } from "./transport.service";

@Module({
  controllers: [TransportController, CarrierShipmentController],
  providers: [TransportService, CarrierShipmentService],
  exports: [TransportService, CarrierShipmentService],
})
export class TransportModule {}
