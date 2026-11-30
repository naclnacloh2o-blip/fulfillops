export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;
  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function csrfToken(): string | undefined {
  const name =
    location.protocol === "https:"
      ? "__Host-fulfillops_csrf"
      : "fulfillops_csrf";
  return document.cookie
    .split("; ")
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

export async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  const method = (options.method ?? "GET").toUpperCase();
  if (options.body && !(options.body instanceof FormData))
    headers.set("Content-Type", "application/json");
  if (
    !["GET", "HEAD", "OPTIONS"].includes(method) &&
    path !== "/api/auth/login"
  ) {
    const token = csrfToken();
    if (token) headers.set("X-CSRF-Token", decodeURIComponent(token));
  }
  let response: Response;
  try {
    response = await fetch(path, {
      ...options,
      headers,
      credentials: "same-origin",
    });
  } catch {
    throw new ApiError(
      0,
      "CONNECTION_ERROR",
      "Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối và thử lại.",
    );
  }
  if (!response.ok) {
    if (
      response.status === 401 &&
      path !== "/api/auth/login" &&
      path !== "/api/auth/me"
    ) {
      window.dispatchEvent(new Event("fulfillops:session-expired"));
    }
    const body: unknown = await response.json().catch(() => null);
    const error =
      body && typeof body === "object"
        ? (body as { code?: unknown; message?: unknown; details?: unknown })
        : {};
    throw new ApiError(
      response.status,
      typeof error.code === "string" ? error.code : "HTTP_ERROR",
      typeof error.message === "string"
        ? error.message
        : "Không thể hoàn thành yêu cầu. Vui lòng thử lại.",
      error.details,
    );
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}
