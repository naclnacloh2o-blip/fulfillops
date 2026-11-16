import { Module } from "@nestjs/common";
import { DatabaseModule } from "./database/database.module";
import { AuthModule } from "./modules/auth/auth.module";
import { HealthModule } from "./modules/health/health.module";
import { ProductsModule } from "./modules/products/products.module";
import { WarehousesModule } from "./modules/warehouses/warehouses.module";
import { InventoryModule } from "./modules/inventory/inventory.module";
import { OrdersModule } from "./modules/orders/orders.module";

@Module({
  imports: [
    DatabaseModule,
    HealthModule,
    AuthModule,
    ProductsModule,
    WarehousesModule,
    InventoryModule,
    OrdersModule,
  ],
})
export class AppModule {}