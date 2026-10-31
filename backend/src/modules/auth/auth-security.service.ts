import { Injectable } from "@nestjs/common";
import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { apiError } from "./api-error";
import { AuthRequest, CookieResponse } from "./auth.types";

const SESSION_DURATION_SECONDS = 8 * 60 * 60;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const CSRF_PATTERN = /^([A-Za-z0-9_-]{43})\.([A-Za-z0-9_-]{43})$/;

function canonicalBase64Url(value: string): Buffer | null {
  try {
    const decoded = Buffer.from(value, "base64url");
    return decoded.toString("base64url") === value ? decoded : null;
  } catch {
    return null;
  }
}

export function parseCookies(header: string | undefined): Map<string, string> {
  const cookies = new Map<string, string>();
  if (!header) return cookies;
  for (const pair of header.split(";")) {
    const separator = pair.indexOf("=");
    if (separator <= 0) continue;
    const name = pair.slice(0, separator).trim();
    const value = pair.slice(separator + 1).trim();
    if (name && !cookies.has(name)) cookies.set(name, value);
  }
  return cookies;
}

export function hashSessionToken(rawToken: string): string {
  return createHash("sha256").update(rawToken, "utf8").digest("hex");
}

function equalUtf8(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left, "utf8");
  const rightBuffer = Buffer.from(right, "utf8");
  return (
    leftBuffer.length === rightBuffer.length &&
    timingSafeEqual(leftBuffer, rightBuffer)
  );
}

export function createCsrfToken(sessionId: string, secret: Buffer): string {
  const random = randomBytes(32).toString("base64url");
  const message = `${Buffer.byteLength(sessionId, "utf8")}:${sessionId}:${Buffer.byteLength(random, "utf8")}:${random}`;
  const signature = createHmac("sha256", secret)
    .update(message, "utf8")
    .digest("base64url");
  return `${random}.${signature}`;
}

export function verifyCsrfToken(
  token: string,
  sessionId: string,
  secret: Buffer,
): boolean {
  const match = CSRF_PATTERN.exec(token);
  if (!match) return false;
  const [, random, signatureText] = match;
  const signature = canonicalBase64Url(signatureText);
  if (!signature || signature.length !== 32) return false;
  const message = `${Buffer.byteLength(sessionId, "utf8")}:${sessionId}:${Buffer.byteLength(random, "utf8")}:${random}`;
  const expected = createHmac("sha256", secret)
    .update(message, "utf8")
    .digest();
  return timingSafeEqual(signature, expected);
}

@Injectable()
export class AuthSecurityService {
  readonly sessionCookieName: string;
  readonly csrfCookieName: string;
  private readonly secureCookies: boolean;
  private readonly allowedOrigins: ReadonlySet<string>;
  private readonly csrfSecret: Buffer;

  constructor() {
    this.secureCookies =
      process.env.AUTH_COOKIE_SECURE === "true" ||
      (process.env.AUTH_COOKIE_SECURE === undefined &&
        process.env.NODE_ENV === "production");
    if (process.env.NODE_ENV === "production" && !this.secureCookies) {
      throw new Error("Secure session cookies are required in production.");
    }
    this.sessionCookieName = this.secureCookies
      ? "__Host-fulfillops_session"
      : "fulfillops_session";
    this.csrfCookieName = this.secureCookies
      ? "__Host-fulfillops_csrf"
      : "fulfillops_csrf";
    this.allowedOrigins = new Set(
      (process.env.AUTH_ALLOWED_ORIGINS ?? "http://localhost:5173")
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean),
    );
    const configuredSecret = process.env.AUTH_CSRF_SECRET;
    const decoded = configuredSecret
      ? canonicalBase64Url(configuredSecret)
      : null;
    if (!decoded || decoded.length < 32) {
      throw new Error(
        "AUTH_CSRF_SECRET must be canonical base64url containing at least 32 random bytes.",
      );
    }
    this.csrfSecret = decoded;
  }

  assertAllowedOrigin(request: AuthRequest, login = false): void {
    const origin = this.header(request, "origin");
    if (!origin || origin === "null" || !this.allowedOrigins.has(origin)) {
      throw apiError(
        login ? 400 : 403,
        "ORIGIN_FORBIDDEN",
        "Origin của yêu cầu không được phép.",
      );
    }
  }

  readSessionToken(request: AuthRequest): string | null {
    const token = parseCookies(this.header(request, "cookie")).get(
      this.sessionCookieName,
    );
    return token && TOKEN_PATTERN.test(token) ? token : null;
  }

  assertCsrf(request: AuthRequest, sessionId: string): void {
    const cookies = parseCookies(this.header(request, "cookie"));
    const cookieToken = cookies.get(this.csrfCookieName);
    const headerToken = this.header(request, "x-csrf-token");
    if (
      !cookieToken ||
      !headerToken ||
      !equalUtf8(cookieToken, headerToken) ||
      !verifyCsrfToken(headerToken, sessionId, this.csrfSecret)
    ) {
      throw apiError(403, "CSRF_INVALID", "CSRF token không hợp lệ.");
    }
  }

  issueSessionCookies(
    response: CookieResponse,
    rawSessionToken: string,
    sessionId: string,
  ): void {
    this.appendCookie(response, this.sessionCookieName, rawSessionToken, true);
    this.appendCookie(
      response,
      this.csrfCookieName,
      createCsrfToken(sessionId, this.csrfSecret),
      false,
    );
  }

  refreshCsrfIfInvalid(
    request: AuthRequest,
    response: CookieResponse,
    sessionId: string,
    expiresAt: Date,
  ): void {
    const token = parseCookies(this.header(request, "cookie")).get(
      this.csrfCookieName,
    );
    if (token && verifyCsrfToken(token, sessionId, this.csrfSecret)) return;
    const remaining = Math.max(
      0,
      Math.floor((expiresAt.getTime() - Date.now()) / 1000),
    );
    this.appendCookie(
      response,
      this.csrfCookieName,
      createCsrfToken(sessionId, this.csrfSecret),
      false,
      remaining,
    );
  }

  clearSessionCookies(response: CookieResponse): void {
    this.appendCookie(response, this.sessionCookieName, "", true, 0);
    this.appendCookie(response, this.csrfCookieName, "", false, 0);
  }

  private appendCookie(
    response: CookieResponse,
    name: string,
    value: string,
    httpOnly: boolean,
    maxAge = SESSION_DURATION_SECONDS,
  ): void {
    const attributes = [
      `${name}=${value}`,
      `Max-Age=${maxAge}`,
      "Path=/",
      "SameSite=Lax",
    ];
    if (httpOnly) attributes.push("HttpOnly");
    if (this.secureCookies) attributes.push("Secure");
    response.append("Set-Cookie", attributes.join("; "));
  }

  private header(request: AuthRequest, name: string): string | undefined {
    const value = request.headers[name];
    return Array.isArray(value) ? value[0] : value;
  }
}
