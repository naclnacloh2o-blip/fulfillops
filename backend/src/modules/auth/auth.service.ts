import { Injectable } from "@nestjs/common";
import { randomBytes } from "node:crypto";
import { isIP } from "node:net";
import { DatabaseService } from "../../database/database.service";
import { apiError } from "./api-error";
import { hashSessionToken } from "./auth-security.service";
import { isCarrierModeEnabled } from "./auth.constants";
import { DUMMY_PASSWORD_HASH, verifyPassword } from "./password";
import { AuthenticatedSession, AuthResponse, UserRole } from "./auth.types";

const SESSION_DURATION_MS = 8 * 60 * 60 * 1000;

@Injectable()
export class AuthService {
  constructor(private readonly database: DatabaseService) {}

  async login(
    username: string,
    password: string,
    metadata: { peerAddress?: string; userAgent?: string } = {},
  ): Promise<{ rawToken: string; sessionId: string; response: AuthResponse }> {
    const user = await this.database.user.findUnique({
      where: { username: username.trim().toLowerCase() },
      select: {
        id: true,
        username: true,
        passwordHash: true,
        role: true,
        active: true,
      },
    });
    const passwordMatches = await verifyPassword(
      password,
      user?.passwordHash ?? DUMMY_PASSWORD_HASH,
    );
    if (
      !user ||
      !passwordMatches ||
      !user.active ||
      (isCarrierModeEnabled() && user.role === "DRIVER")
    ) {
      throw apiError(
        401,
        "INVALID_CREDENTIALS",
        "Tên đăng nhập hoặc mật khẩu không đúng.",
      );
    }
    const rawToken = randomBytes(32).toString("base64url");
    const loggedInAt = new Date();
    const expiresAt = new Date(loggedInAt.getTime() + SESSION_DURATION_MS);
    const ipAddress = metadata.peerAddress && isIP(metadata.peerAddress) ? metadata.peerAddress : null;
    const userAgent = metadata.userAgent?.trim().slice(0, 500) || null;
    const session = await this.database.$transaction(async (tx) => {
      const updated = await tx.user.updateMany({
        where: { id: user.id, active: true, passwordHash: user.passwordHash, role: user.role },
        data: { lastLoginAt: loggedInAt },
      });
      if (updated.count !== 1) {
        throw apiError(401, "INVALID_CREDENTIALS", "Tên đăng nhập hoặc mật khẩu không đúng.");
      }
      return tx.session.create({
        data: {
          userId: user.id,
          tokenHash: hashSessionToken(rawToken),
          createdAt: loggedInAt,
          expiresAt,
          ipAddress,
          userAgent,
        },
        select: { id: true },
      });
    });
    const authenticated: AuthenticatedSession = {
      sessionId: session.id,
      expiresAt,
      user: {
        id: user.id,
        username: user.username,
        role: user.role as UserRole,
      },
    };
    return {
      rawToken,
      sessionId: session.id,
      response: this.toResponse(authenticated),
    };
  }

  async authenticateSession(rawToken: string): Promise<AuthenticatedSession> {
    const session = await this.database.session.findUnique({
      where: { tokenHash: hashSessionToken(rawToken) },
      select: {
        id: true,
        expiresAt: true,
        revokedAt: true,
        user: {
          select: { id: true, username: true, role: true, active: true },
        },
      },
    });
    if (
      !session ||
      session.revokedAt !== null ||
      session.expiresAt.getTime() <= Date.now() ||
      !session.user.active ||
      (isCarrierModeEnabled() && session.user.role === "DRIVER")
    ) {
      throw apiError(
        401,
        "AUTHENTICATION_REQUIRED",
        "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.",
      );
    }
    return {
      sessionId: session.id,
      expiresAt: session.expiresAt,
      user: {
        id: session.user.id,
        username: session.user.username,
        role: session.user.role as UserRole,
      },
    };
  }

  async logout(sessionId: string): Promise<void> {
    const result = await this.database.session.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (result.count !== 1)
      throw apiError(
        401,
        "AUTHENTICATION_REQUIRED",
        "Phiên đăng nhập không còn hợp lệ.",
      );
  }

  toResponse(session: AuthenticatedSession): AuthResponse {
    return {
      user: session.user,
      session_expires_at: session.expiresAt.toISOString(),
    };
  }
}
