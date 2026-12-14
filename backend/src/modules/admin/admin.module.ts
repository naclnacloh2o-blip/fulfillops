import { Module } from "@nestjs/common";
import { AdminUsersController } from "./admin-users.controller";
import { AdminUsersService } from "./admin-users.service";
import { AdminCarriersController } from "./admin-carriers.controller";
import { AdminCarriersService } from "./admin-carriers.service";

@Module({
  controllers: [AdminUsersController, AdminCarriersController],
  providers: [AdminUsersService, AdminCarriersService],
})
export class AdminModule {}
