import { Module } from "@nestjs/common";
import { DatabaseModule } from "./database/database.module";
import { AdminModule } from "./modules/admin/admin.module";
import { CarrierModeController } from "./modules/shared/carrier-mode.controller";
import { AuthModule } from "./modules/auth/auth.module";
import { HealthModule } from "./modules/health/health.module";
import { ProductsModule } from "./modules/products/products.module";
import { WarehousesModule } from "./modules/warehouses/warehouses.module";
import { InventoryModule } from "./modules/inventory/inventory.module";
import { OrdersModule } from "./modules/orders/orders.module";
import { FulfillmentModule } from "./modules/fulfillment/fulfillment.module";
import { TransportModule } from "./modules/transport/transport.module";
import { ControlModule } from "./modules/control/control.module";

@Module({
  controllers: [CarrierModeController],
  imports: [DatabaseModule, AdminModule, HealthModule, AuthModule, ProductsModule, WarehousesModule, InventoryModule, OrdersModule, FulfillmentModule, TransportModule, ControlModule],
})
export class AppModule {}
