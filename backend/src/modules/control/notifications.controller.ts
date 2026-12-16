import {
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
import type { AuthRequest } from "../auth/auth.types";
import { alertUuid } from "./alerts.validation";
import { NotificationsService } from "./notifications.service";

@Controller("control/notifications")
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get("unread-count")
  @Authorized("COORDINATOR")
  unreadCount(@Req() request: AuthRequest) {
    return this.notifications.unreadCount(request.auth!.user.id);
  }

  @Get()
  @Authorized("COORDINATOR")
  list(
    @Req() request: AuthRequest,
    @Query() query: Record<string, unknown>,
  ) {
    return this.notifications.list(request.auth!.user.id, query);
  }

  @Patch(":id/read")
  @Authorized("COORDINATOR")
  markRead(@Req() request: AuthRequest, @Param("id") id: string) {
    return this.notifications.markRead(
      alertUuid(id, "notification_id"),
      request.auth!.user.id,
    );
  }

  @Post("read-all")
  @Authorized("COORDINATOR")
  @HttpCode(200)
  markAllRead(@Req() request: AuthRequest) {
    return this.notifications.markAllRead(request.auth!.user.id);
  }
}
