import { Body, Controller, Get, Param, Patch, Post, Query, Req } from "@nestjs/common";
import { Authorized } from "../auth/auth.decorators";
import type { AuthRequest } from "../auth/auth.types";
import { assertJsonContentType } from "../orders/orders.validation";
import { AdminCarriersService } from "./admin-carriers.service";
import { validateCarrierId, validateCarrierList, validateCreateCarrier, validateUpdateCarrier } from "./admin-carriers.validation";

@Controller("admin/carriers")
@Authorized("ADMIN")
export class AdminCarriersController {
  constructor(private readonly carriers: AdminCarriersService) {}
  @Get() list(@Query() query: Record<string, unknown>) { return this.carriers.list(validateCarrierList(query)); }
  @Post() create(@Req() request: AuthRequest, @Body() body: unknown) { assertJsonContentType(request.headers); return this.carriers.create(validateCreateCarrier(body), request.auth!.user.id); }
  @Patch(":id") update(@Req() request: AuthRequest, @Param("id") id: string, @Body() body: unknown) { assertJsonContentType(request.headers); return this.carriers.update(validateCarrierId(id), validateUpdateCarrier(body), request.auth!.user.id); }
}
