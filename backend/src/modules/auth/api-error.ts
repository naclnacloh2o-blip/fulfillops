import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";

export interface ApiErrorBody {
  code: string;
  message: string;
  details: readonly unknown[];
}

export class ApiException extends HttpException {
  constructor(status: number, body: ApiErrorBody) {
    super(body, status);
  }
}

interface ErrorRequest {
  method?: string;
  url?: string;
  headers?: Record<string, string | string[] | undefined>;
}

interface ErrorResponse {
  status(statusCode: number): ErrorResponse;
  setHeader?(name: string, value: string): void;
  json(body: ApiErrorBody): void;
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);
  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<ErrorRequest>();
    const response = http.getResponse<ErrorResponse>();
    if (exception instanceof ApiException) {
      response
        .status(exception.getStatus())
        .json(exception.getResponse() as ApiErrorBody);
      return;
    }
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const invalidJson = status === HttpStatus.BAD_REQUEST;
      response.status(status).json({
        code: invalidJson ? "INVALID_JSON" : "HTTP_ERROR",
        message: invalidJson
          ? "Nội dung JSON không hợp lệ."
          : "Yêu cầu không thể được xử lý.",
        details: [],
      });
      return;
    }
    const headerRequestId = request?.headers?.["x-request-id"];
    const requestId =
      typeof headerRequestId === "string" && headerRequestId.trim().length > 0
        ? headerRequestId.trim().slice(0, 100)
        : randomUUID();
    const errRecord =
      exception && typeof exception === "object"
        ? (exception as { name?: unknown; code?: unknown })
        : {};
    const logPayload = {
      request_id: requestId,
      method: request?.method ?? "UNKNOWN",
      path: (request?.url ?? "").split("?", 1)[0],
      error_name: typeof errRecord.name === "string" ? errRecord.name : "Error",
      error_code: typeof errRecord.code === "string" ? errRecord.code : null,
    };
    this.logger.error(JSON.stringify(logPayload));
    if (typeof response.setHeader === "function") {
      response.setHeader("X-Request-Id", requestId);
    }
    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      code: "INTERNAL_ERROR",
      message: "Hệ thống gặp lỗi ngoài dự kiến.",
      details: [],
    });
  }
}

export function apiError(
  status: number,
  code: string,
  message: string,
  details: readonly unknown[] = [],
): ApiException {
  return new ApiException(status, { code, message, details });
}
