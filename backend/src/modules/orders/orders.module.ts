import { Module } from "@nestjs/common";
import {
  OrderImportsController,
  OrdersController,
} from "./orders.controller";
import { CarrierOrdersService } from "./carrier-orders.service";
import { OrdersService } from "./orders.service";

@Module({
  controllers: [OrdersController, OrderImportsController],
  providers: [OrdersService, CarrierOrdersService],
  exports: [OrdersService, CarrierOrdersService],
})
export class OrdersModule {}