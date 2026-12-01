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
import { IncomingMessage } from "node:http";
import { apiError } from "../auth/api-error";
import { Authorized } from "../auth/auth.decorators";
import { AuthRequest } from "../auth/auth.types";
import { MAX_CSV_FILE_BYTES } from "./csv-import.parser";
import { CarrierOrdersService } from "./carrier-orders.service";
import { OrdersService } from "./orders.service";
import {
  CsvImportSuccessResponse,
  OrderAuditItemResponse,
  OrderAvailabilityResponse,
  OrderDetailResponse,
  OrderListItemResponse,
  PaginatedResponse,
} from "./orders.types";
import { assertJsonContentType } from "./orders.validation";

function extractBoundary(contentTypeHeader: string | undefined): string | null {
  if (!contentTypeHeader) return null;
  const parts = contentTypeHeader.split(";");
  const mime = parts[0].trim().toLowerCase();
  if (mime !== "multipart/form-data") return null;
  for (let i = 1; i < parts.length; i += 1) {
    const param = parts[i].trim();
    if (param.toLowerCase().startsWith("boundary=")) {
      let boundary = param.slice("boundary=".length).trim();
      if (
        boundary.length >= 2 &&
        boundary.startsWith('"') &&
        boundary.endsWith('"')
      ) {
        boundary = boundary.slice(1, -1);
      }
      return boundary.length > 0 ? boundary : null;
    }
  }
  return null;
}

export function parseMultipartSingleCsvFile(
  rawBody: Buffer,
  boundary: string,
): Buffer {
  const dashBoundary = Buffer.from(`--${boundary}`, "utf8");
  const crlf = Buffer.from("\r\n", "utf8");
  const doubleCrlf = Buffer.from("\r\n\r\n", "utf8");

  let pos = rawBody.indexOf(dashBoundary);
  if (pos === -1) {
    throw apiError(400, "CSV_FILE_REQUIRED", "Thiếu file CSV trong yêu cầu.");
  }

  let extractedFile: Buffer | null = null;
  let partCount = 0;
  let closed = false;

  while (pos !== -1) {
    const afterBoundary = pos + dashBoundary.length;
    if (afterBoundary + 2 <= rawBody.length) {
      const nextTwo = rawBody
        .subarray(afterBoundary, afterBoundary + 2)
        .toString("utf8");
      if (nextTwo === "--") {
        closed = true;
        break;
      }
    }

    const partStart = rawBody
      .subarray(afterBoundary, afterBoundary + 2)
      .equals(crlf)
      ? afterBoundary + 2
      : afterBoundary;

    let nextBoundaryPos = rawBody.indexOf(dashBoundary, partStart);
    while (nextBoundaryPos !== -1) {
      const after = nextBoundaryPos + dashBoundary.length;
      const suffix = rawBody.subarray(after, after + 2).toString("utf8");
      if (
        nextBoundaryPos >= 2 &&
        rawBody.subarray(nextBoundaryPos - 2, nextBoundaryPos).equals(crlf) &&
        (suffix === "\r\n" || suffix === "--")
      ) break;
      nextBoundaryPos = rawBody.indexOf(dashBoundary, nextBoundaryPos + 1);
    }
    if (nextBoundaryPos === -1) {
      break;
    }

    const headerEndPos = rawBody.indexOf(doubleCrlf, partStart);
    if (headerEndPos === -1 || headerEndPos >= nextBoundaryPos) {
      throw apiError(400, "CSV_MALFORMED", "Multipart header không hợp lệ.");
    }

    const headerText = rawBody
      .subarray(partStart, headerEndPos)
      .toString("utf8");
    const contentStart = headerEndPos + doubleCrlf.length;
    let contentEnd = nextBoundaryPos;
    if (
      contentEnd - 2 >= contentStart &&
      rawBody.subarray(contentEnd - 2, contentEnd).equals(crlf)
    ) {
      contentEnd -= 2;
    }

    const dispositionLine = headerText
      .split("\r\n")
      .find((line) => line.toLowerCase().startsWith("content-disposition:"));

    if (!dispositionLine) {
      throw apiError(400, "CSV_MALFORMED", "Thiếu Content-Disposition.");
    }

    const nameMatch = /\bname="([^"]+)"/i.exec(dispositionLine);
    const filenameMatch = /\bfilename="([^"]*)"/i.exec(dispositionLine);
    const fieldName = nameMatch ? nameMatch[1] : "";

    partCount += 1;
    if (partCount > 1 || fieldName !== "file" || !filenameMatch) {
      throw apiError(
        400,
        "CSV_MULTIPLE_FILES",
        "Request chỉ được phép gửi đúng một part có tên là file.",
      );
    }

    const partContent = rawBody.subarray(contentStart, contentEnd);
    if (partContent.byteLength > MAX_CSV_FILE_BYTES) {
      throw apiError(
        413,
        "CSV_FILE_TOO_LARGE",
        "Dung lượng file CSV vượt quá giới hạn 5 MiB.",
      );
    }

    extractedFile = Buffer.from(partContent);
    pos = nextBoundaryPos;
  }

  if (!closed) {
    throw apiError(400, "CSV_MALFORMED", "Multipart chưa kết thúc hợp lệ.");
  }

  if (!extractedFile || partCount === 0) {
    throw apiError(400, "CSV_FILE_REQUIRED", "Vui lòng đính kèm một file CSV.");
  }

  return extractedFile;
}

async function readMultipartRequestStream(
  request: IncomingMessage,
  maxStreamBytes: number,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;

    request.on("data", (chunk: Buffer | string) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buf.byteLength;
      if (totalBytes > maxStreamBytes) {
        settled = true;
        reject(
          apiError(
            413,
            "CSV_FILE_TOO_LARGE",
            "Dung lượng file CSV vượt quá giới hạn 5 MiB.",
          ),
        );
        return;
      }
      chunks.push(buf);
    });

    request.on("end", () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks));
    });

    request.on("error", (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

@Controller("orders")
export class OrdersController {
  constructor(private readonly ordersService: OrdersService, private readonly carrierOrders: CarrierOrdersService) {}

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

  @Get(":id/audit")
  @Authorized("COORDINATOR")
  async getOrderAudit(
    @Param("id") id: string,
    @Query() query: Record<string, unknown>,
  ): Promise<PaginatedResponse<OrderAuditItemResponse>> {
    return this.ordersService.getOrderAudit(id, query);
  }

  @Get(":id")
  @Authorized("COORDINATOR", "WAREHOUSE_STAFF", "DRIVER")
  async getOrder(
    @Req() request: AuthRequest,
    @Param("id") id: string,
  ): Promise<OrderDetailResponse> {
    return this.ordersService.getOrderById(request.auth!.user.role, id);
  }

  @Patch(":id/delivery-deadline")
  @Authorized("COORDINATOR")
  changeDeliveryDeadline(@Req() request: AuthRequest, @Param("id") id: string, @Body() body: unknown) {
    assertJsonContentType(request.headers);
    return this.carrierOrders.deadline(id, body, request.auth!.user.id);
  }

  @Patch(":id")
  @Authorized("COORDINATOR")
  async updateOrder(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Body() body: unknown,
  ): Promise<OrderDetailResponse> {
    assertJsonContentType(request.headers);
    return this.ordersService.updateOrder(id, body, request.auth?.user.id);
  }

  @Post(":id/confirm")
  @Authorized("COORDINATOR")
  @HttpCode(200)
  async confirmOrder(
    @Req() request: AuthRequest,
    @Param("id") id: string,
  ): Promise<OrderDetailResponse> {
    return this.ordersService.confirmOrder(id, request.auth?.user.id);
  }

  @Post(":id/cancel")
  @Authorized("COORDINATOR")
  @HttpCode(200)
  async cancelOrder(
    @Req() request: AuthRequest,
    @Param("id") id: string,
    @Body() body?: unknown,
  ): Promise<OrderDetailResponse> {
    return this.ordersService.cancelOrder(id, request.auth?.user.id, body);
  }

  @Get(":id/availability")
  @Authorized("COORDINATOR", "WAREHOUSE_STAFF")
  async getAvailability(
    @Param("id") id: string,
  ): Promise<OrderAvailabilityResponse> {
    return this.ordersService.getOrderAvailability(id);
  }
}

@Controller("order-imports")
export class OrderImportsController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post("csv")
  @Authorized("COORDINATOR")
  @HttpCode(201)
  async importCsv(
    @Req() request: AuthRequest & IncomingMessage,
  ): Promise<CsvImportSuccessResponse> {
    const rawContentType = request.headers["content-type"];
    const contentType = Array.isArray(rawContentType)
      ? rawContentType[0]
      : rawContentType;
    const boundary = extractBoundary(contentType);
    if (!boundary) {
      throw apiError(
        415,
        "UNSUPPORTED_MEDIA_TYPE",
        "Endpoint này yêu cầu multipart/form-data.",
      );
    }

    const rawMultipart = await readMultipartRequestStream(
      request,
      MAX_CSV_FILE_BYTES + 64 * 1024,
    );
    const fileBuffer = parseMultipartSingleCsvFile(rawMultipart, boundary);
    return this.ordersService.importCsvOrders(
      request.auth!.user.id,
      fileBuffer,
    );
  }
}
