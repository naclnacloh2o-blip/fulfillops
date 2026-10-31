import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { apiError } from "./api-error";
import { AUTH_PUBLIC_KEY, AUTH_ROLES_KEY } from "./auth.constants";
import { AuthSecurityService } from "./auth-security.service";
import { AuthService } from "./auth.service";
import { AuthRequest, UserRole } from "./auth.types";

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(
    private readonly authService: AuthService,
    private readonly security: AuthSecurityService,
    private readonly reflector: Reflector,
  ) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (
      this.reflector.getAllAndOverride<boolean>(AUTH_PUBLIC_KEY, [
        context.getHandler(),
        context.getClass(),
      ])
    )
      return true;
    const request = context.switchToHttp().getRequest<AuthRequest>();
    const rawToken = this.security.readSessionToken(request);
    if (!rawToken)
      throw apiError(
        401,
        "AUTHENTICATION_REQUIRED",
        "Bạn cần đăng nhập để thực hiện yêu cầu này.",
      );
    request.auth = await this.authService.authenticateSession(rawToken);
    return true;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(context: ExecutionContext): boolean {
    if (
      this.reflector.getAllAndOverride<boolean>(AUTH_PUBLIC_KEY, [
        context.getHandler(),
        context.getClass(),
      ])
    )
      return true;
    const roles = this.reflector.getAllAndOverride<UserRole[]>(AUTH_ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!roles || roles.length === 0) {
      throw apiError(
        403,
        "FORBIDDEN",
        "Endpoint chưa cấu hình quyền truy cập.",
      );
    }
    const request = context.switchToHttp().getRequest<AuthRequest>();
    if (!request.auth || !roles.includes(request.auth.user.role)) {
      throw apiError(
        403,
        "FORBIDDEN",
        "Bạn không có quyền thực hiện yêu cầu này.",
      );
    }
    return true;
  }
}

@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(
    private readonly security: AuthSecurityService,
    private readonly reflector: Reflector,
  ) {}
  canActivate(context: ExecutionContext): boolean {
    if (
      this.reflector.getAllAndOverride<boolean>(AUTH_PUBLIC_KEY, [
        context.getHandler(),
        context.getClass(),
      ])
    )
      return true;
    const request = context.switchToHttp().getRequest<AuthRequest>();
    if (["GET", "HEAD", "OPTIONS"].includes(request.method.toUpperCase()))
      return true;
    if (!request.auth)
      throw apiError(
        401,
        "AUTHENTICATION_REQUIRED",
        "Bạn cần đăng nhập để thực hiện yêu cầu này.",
      );
    this.security.assertAllowedOrigin(request);
    this.security.assertCsrf(request, request.auth.sessionId);
    return true;
  }
}
