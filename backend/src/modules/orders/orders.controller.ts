import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from "@nestjs/common";
import { Authorized } from "../auth/auth.decorators";
import { AuthRequest } from "../auth/auth.types";
import { OrdersService } from "./orders.service";
import {
  OrderDetailResponse,
  OrderListItemResponse,
  PaginatedResponse,
} from "./orders.types";
import { assertJsonContentType } from "./orders.validation";

@Controller("orders")
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get("suggest-code")
  @Authorized("COORDINATOR")
  async suggestCode(): Promise<{ order_code: string }> {
    return this.ordersService.suggestCode();
  }

  @Post()
  @Authorized("COORDINATOR")
  @HttpCode(201)
  async createOrder(
    @Req() request: AuthRequest,
    @Body() body: unknown,
  ): Promise<OrderDetailResponse> {
    assertJsonContentType(request.headers);
    return this.ordersService.createOrder(request.auth!.user.id, body);
  }

  @Get()
  @Authorized("COORDINATOR", "WAREHOUSE_STAFF", "DRIVER")
  async listOrders(
    @Req() request: AuthRequest,
    @Query() query: Record<string, unknown>,
  ): Promise<PaginatedResponse<OrderListItemResponse>> {
    return this.ordersService.listOrders(request.auth!.user.role, query);
  }

  @Get(":id")
  @Authorized("COORDINATOR", "WAREHOUSE_STAFF", "DRIVER")
  async getOrder(
    @Req() request: AuthRequest,
    @Param("id") id: string,
  ): Promise<OrderDetailResponse> {
    return this.ordersService.getOrderById(request.auth!.user.role, id);
  }

  @Patch(":id")
  @Authorized("COORDINATOR")
  async updateOrder(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ): Promise<OrderDetailResponse> {
    assertJsonContentType(request.headers);
    return this.ordersService.updateOrder(id, body);
  }

  @Post(":id/confirm")
  @Authorized("COORDINATOR")
  @HttpCode(200)
  async confirmOrder(@Param("id") id: string): Promise<OrderDetailResponse> {
    return this.ordersService.confirmOrder(id);
  }

  @Post(":id/cancel")
  @Authorized("COORDINATOR")
  @HttpCode(200)
  async cancelOrder(@Param("id") id: string): Promise<OrderDetailResponse> {
    return this.ordersService.cancelOrder(id);
  }
}