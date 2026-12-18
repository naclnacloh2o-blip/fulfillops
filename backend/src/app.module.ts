import { Module } from "@nestjs/common";
import { DatabaseModule } from "./database/database.module";
import { AuthModule } from "./modules/auth/auth.module";
import { HealthModule } from "./modules/health/health.module";
import { ProductsModule } from "./modules/products/products.module";
import { WarehousesModule } from "./modules/warehouses/warehouses.module";
import { InventoryModule } from "./modules/inventory/inventory.module";
import { OrdersModule } from "./modules/orders/orders.module";
import { FulfillmentModule } from "./modules/fulfillment/fulfillment.module";
import { TransportModule } from "./modules/transport/transport.module";
import { ReconciliationModule } from "./modules/reconciliation/reconciliation.module";
import { AdminModule } from "./modules/admin/admin.module";
import { AlertInboxModule } from "./modules/control/alert-inbox.module";

@Module({
  imports: [
    DatabaseModule,
    HealthModule,
    AuthModule,
    AdminModule,
    ProductsModule,
    WarehousesModule,
    InventoryModule,
    OrdersModule,
    FulfillmentModule,
    TransportModule,
    ReconciliationModule,
    AlertInboxModule,
  ],
})
export class AppModule {}
