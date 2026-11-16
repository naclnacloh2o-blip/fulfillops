import { Module } from "@nestjs/common";
import {
  OrderImportsController,
  OrdersController,
} from "./orders.controller";
import { OrdersService } from "./orders.service";

@Module({
  controllers: [OrdersController, OrderImportsController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}