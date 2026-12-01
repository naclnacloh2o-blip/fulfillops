import { Module } from "@nestjs/common";
import { TransportController } from "./transport.controller";
import { TransportService } from "./transport.service";
import { CarrierAdminController, CarrierDemoController } from "./carrier.controller";
import { CarrierService } from "./carrier.service";

@Module({
  controllers: [TransportController, CarrierAdminController, CarrierDemoController],
  providers: [TransportService, CarrierService],
  exports: [TransportService, CarrierService],
})
export class TransportModule {}
