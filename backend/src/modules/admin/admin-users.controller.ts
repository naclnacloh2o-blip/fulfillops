import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from "@nestjs/common";
import { Authorized } from "../auth/auth.decorators";
import type { AuthRequest } from "../auth/auth.types";
import { assertJsonContentType } from "../orders/orders.validation";
import { AdminUsersService } from "./admin-users.service";
import {
  validateAdminUserId,
  validateAdminUserListQuery,
  validateCreateAdminUser,
  validateUpdateAdminUser,
} from "./admin-users.validation";

@Controller("admin/users")
@Authorized("ADMIN")
export class AdminUsersController {
  constructor(private readonly users: AdminUsersService) {}

  @Get()
  list(@Query() query: Record<string, unknown>) {
    return this.users.list(validateAdminUserListQuery(query));
  }

  @Post()
  create(@Req() request: AuthRequest, @Body() body: unknown) {
    assertJsonContentType(request.headers);
    return this.users.create(
      validateCreateAdminUser(body),
      request.auth!.user.id,
    );
  }

  @Get(":id")
  get(@Param("id") id: string) {
    return this.users.get(validateAdminUserId(id));
  }

  @Patch(":id")
  update(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    assertJsonContentType(request.headers);
    return this.users.update(
      validateAdminUserId(id),
      validateUpdateAdminUser(body),
      request.auth!.user.id,
    );
  }
}
