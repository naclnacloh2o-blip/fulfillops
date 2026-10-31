import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";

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

interface ErrorResponse {
  status(statusCode: number): ErrorResponse;
  json(body: ApiErrorBody): void;
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);
  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<ErrorResponse>();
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
    this.logger.error("Không xử lý được request do lỗi nội bộ; kiểm tra tình trạng dịch vụ.");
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
