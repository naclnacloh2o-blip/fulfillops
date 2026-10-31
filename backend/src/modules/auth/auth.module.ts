import { Module } from "@nestjs/common";
import { APP_FILTER, APP_GUARD } from "@nestjs/core";
import { AuthController } from "./auth.controller";
import { ApiExceptionFilter } from "./api-error";
import { CsrfGuard, RolesGuard, SessionAuthGuard } from "./auth.guards";
import { AuthSecurityService } from "./auth-security.service";
import { AuthService } from "./auth.service";

@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthSecurityService,
    SessionAuthGuard,
    RolesGuard,
    CsrfGuard,
    { provide: APP_FILTER, useClass: ApiExceptionFilter },
    { provide: APP_GUARD, useExisting: SessionAuthGuard },
    { provide: APP_GUARD, useExisting: RolesGuard },
    { provide: APP_GUARD, useExisting: CsrfGuard },
  ],
  exports: [
    AuthService,
    AuthSecurityService,
    SessionAuthGuard,
    RolesGuard,
    CsrfGuard,
  ],
})
export class AuthModule {}
