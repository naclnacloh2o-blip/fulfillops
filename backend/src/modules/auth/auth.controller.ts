import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Post,
  Req,
  Res,
} from "@nestjs/common";
import type { IncomingMessage } from "node:http";
import { apiError } from "./api-error";
import { Authorized, Public } from "./auth.decorators";
import { AuthSecurityService } from "./auth-security.service";
import { AuthService } from "./auth.service";
import { AuthRequest, AuthResponse, CookieResponse } from "./auth.types";

interface LoginBody {
  username: string;
  password: string;
}

function validateLoginBody(body: unknown): LoginBody {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw apiError(
      422,
      "VALIDATION_FAILED",
      "Dữ liệu đăng nhập không hợp lệ.",
      [{ field: "body", reason: "must_be_object" }],
    );
  }
  const record = body as Record<string, unknown>;
  const keys = Object.keys(record);
  const username = record.username;
  const password = record.password;
  const normalizedLength =
    typeof username === "string" ? username.trim().length : 0;
  const invalid =
    keys.some((key) => key !== "username" && key !== "password") ||
    keys.length !== 2 ||
    typeof username !== "string" ||
    normalizedLength < 3 ||
    normalizedLength > 50 ||
    typeof password !== "string" ||
    password.length < 1 ||
    password.length > 256;
  if (invalid) {
    throw apiError(
      422,
      "VALIDATION_FAILED",
      "Dữ liệu đăng nhập không hợp lệ.",
      [
        { field: "username", reason: "invalid" },
        { field: "password", reason: "invalid" },
      ],
    );
  }
  return { username, password };
}

@Controller("auth")
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly security: AuthSecurityService,
  ) {}

  @Post("login")
  @Public()
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  async login(
    @Req() request: AuthRequest & Pick<IncomingMessage, "socket">,
    @Res({ passthrough: true }) response: CookieResponse,
    @Body() body: unknown,
  ): Promise<AuthResponse> {
    this.assertJson(request);
    this.security.assertAllowedOrigin(request, true);
    const input = validateLoginBody(body);
    const userAgent = request.headers["user-agent"];
    const result = await this.authService.login(input.username, input.password, {
      peerAddress: request.socket.remoteAddress,
      userAgent: typeof userAgent === "string" ? userAgent : undefined,
    });
    this.security.issueSessionCookies(
      response,
      result.rawToken,
      result.sessionId,
    );
    return result.response;
  }

  @Get("me")
  @Authorized("ADMIN", "COORDINATOR", "WAREHOUSE_STAFF", "DRIVER")
  @Header("Cache-Control", "no-store")
  me(
    @Req() request: AuthRequest,
    @Res({ passthrough: true }) response: CookieResponse,
  ): AuthResponse {
    this.security.refreshCsrfIfInvalid(
      request,
      response,
      request.auth!.sessionId,
      request.auth!.expiresAt,
    );
    return this.authService.toResponse(request.auth!);
  }

  @Post("logout")
  @Authorized("ADMIN", "COORDINATOR", "WAREHOUSE_STAFF", "DRIVER")
  @HttpCode(204)
  @Header("Cache-Control", "no-store")
  async logout(
    @Req() request: AuthRequest,
    @Res({ passthrough: true }) response: CookieResponse,
  ): Promise<void> {
    await this.authService.logout(request.auth!.sessionId);
    this.security.clearSessionCookies(response);
  }

  private assertJson(request: AuthRequest): void {
    const contentType = request.headers["content-type"];
    const value = Array.isArray(contentType) ? contentType[0] : contentType;
    if (
      !value ||
      value.split(";", 1)[0].trim().toLowerCase() !== "application/json"
    ) {
      throw apiError(
        415,
        "UNSUPPORTED_MEDIA_TYPE",
        "Endpoint này chỉ nhận application/json.",
      );
    }
  }
}
