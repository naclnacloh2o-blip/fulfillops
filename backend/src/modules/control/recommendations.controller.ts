import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
} from "@nestjs/common";
import { Authorized } from "../auth/auth.decorators";
import type { AuthRequest } from "../auth/auth.types";
import { assertJsonContentType } from "../orders/orders.validation";
import { requireLegacyWrites } from "../shared/carrier-mode";
import { RecommendationsService } from "./recommendations.service";

@Controller("control/recommendations")
@Authorized("COORDINATOR")
export class RecommendationsController {
  constructor(private readonly recommendations: RecommendationsService) {}
  @Get() list(@Query() query: Record<string, unknown>) {
    return this.recommendations.list(query);
  }
  @Get(":id") get(@Param("id") id: string) {
    return this.recommendations.get(id);
  }
  @Post() generate(@Req() request: AuthRequest, @Body() body: unknown) {
    requireLegacyWrites();
    assertJsonContentType(request.headers);
    return this.recommendations.generate(body, request.auth!.user.id);
  }
  @Post(":id/approve")
  @HttpCode(200)
  approve(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    requireLegacyWrites();
    assertJsonContentType(request.headers);
    return this.recommendations.approve(id, body, request.auth!.user.id);
  }
  @Post(":id/reject")
  @HttpCode(200)
  reject(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    requireLegacyWrites();
    assertJsonContentType(request.headers);
    return this.recommendations.reject(id, body, request.auth!.user.id);
  }
}
