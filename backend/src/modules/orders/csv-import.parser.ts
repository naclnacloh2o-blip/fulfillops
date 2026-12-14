import { ApiException, apiError } from "../auth/api-error";
import { CsvRowErrorDetail } from "./orders.types";
import {
  CODE_PATTERN,
  MAX_INT32,
  MAX_ORDER_ITEMS,
  normalizeCode,
} from "./orders.validation";

export const MAX_CSV_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_CSV_DATA_RECORDS = 5_000;
export const MAX_CSV_ERRORS_RETURNED = 100;

const REQUIRED_CSV_HEADERS = [
  "order_code",
  "recipient_name",
  "delivery_address",
  "product_code",
  "quantity",
] as const;

const OPTIONAL_CSV_HEADERS = ["recipient_phone"] as const;

type CsvColumnName =
  | (typeof REQUIRED_CSV_HEADERS)[number]
  | (typeof OPTIONAL_CSV_HEADERS)[number];

export interface ParsedCsvRow {
  row: number;
  order_code: string;
  recipient_name: string;
  recipient_phone: string | null;
  delivery_address: string;
  product_code: string;
  quantity: number;
}

export interface ParsedCsvOrderGroup {
  order_code: string;
  recipient_name: string;
  recipient_phone: string | null;
  delivery_address: string;
  first_row: number;
  rows: number[];
  items: {
    row: number;
    product_code: string;
    quantity: number;
  }[];
}

export function throwCsvValidationFailed(
  allErrors: readonly CsvRowErrorDetail[],
): never {
  throwCsvErrors(422, "CSV_VALIDATION_FAILED", "Không có đơn nào được nhập vì dữ liệu còn lỗi", allErrors);
}

export function throwCsvErrors(
  status: number,
  code: string,
  message: string,
  allErrors: readonly CsvRowErrorDetail[],
): never {
  const details = allErrors.slice(0, MAX_CSV_ERRORS_RETURNED);
  const response = {
    code,
    message,
    details,
    error_count_total: allErrors.length,
    error_count_returned: details.length,
    has_more_errors: allErrors.length > details.length,
  };
  throw new ApiException(status, response);
}

interface RawCsvRecord {
  row: number;
  fields: string[];
  hadQuotes: boolean;
}

// Task 3.1: Tách bản ghi CSV theo RFC 4180, hỗ trợ xuống dòng trong dấu nháy kép
// và giữ đúng số dòng vật lý bắt đầu mỗi bản ghi (header = dòng 1)
function tokenizeCsv(text: string): RawCsvRecord[] {
  const records: RawCsvRecord[] = [];
  let fields: string[] = [];
  let currentField = "";
  let inQuotes = false;
  let fieldQuoted = false;
  let recordHadQuotes = false;
  let afterClosingQuote = false;
  let physicalLine = 1;
  let recordStartLine = 1;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < text.length && text[i + 1] === '"') {
          currentField += '"';
          i += 1;
        } else {
          inQuotes = false;
          afterClosingQuote = true;
        }
      } else if (ch === "\r") {
        if (i + 1 < text.length && text[i + 1] === "\n") {
          currentField += "\r\n";
          i += 1;
        } else {
          currentField += "\r";
        }
        physicalLine += 1;
      } else if (ch === "\n") {
        currentField += "\n";
        physicalLine += 1;
      } else {
        currentField += ch;
      }
      continue;
    }

    if (afterClosingQuote) {
      if (ch === ",") {
        fields.push(currentField);
        currentField = "";
        fieldQuoted = false;
        afterClosingQuote = false;
        continue;
      }
      if (ch === "\r" || ch === "\n") {
        if (ch === "\r" && i + 1 < text.length && text[i + 1] === "\n") {
          i += 1;
        }
        fields.push(currentField);
        records.push({
          row: recordStartLine,
          fields,
          hadQuotes: recordHadQuotes,
        });
        fields = [];
        currentField = "";
        fieldQuoted = false;
        recordHadQuotes = false;
        afterClosingQuote = false;
        physicalLine += 1;
        recordStartLine = physicalLine;
        continue;
      }
      throw apiError(
        400,
        "CSV_MALFORMED",
        "Cú pháp dấu nháy trong CSV không hợp lệ.",
        [{ row: recordStartLine, field: "row", reason: "INVALID_QUOTE" }],
      );
    }

    if (ch === '"') {
      if (currentField.length === 0 && !fieldQuoted) {
        inQuotes = true;
        fieldQuoted = true;
        recordHadQuotes = true;
        continue;
      }
      throw apiError(
        400,
        "CSV_MALFORMED",
        "Cú pháp dấu nháy trong CSV không hợp lệ.",
        [{ row: recordStartLine, field: "row", reason: "INVALID_QUOTE" }],
      );
    }

    if (ch === ",") {
      fields.push(currentField);
      currentField = "";
      fieldQuoted = false;
      continue;
    }

    if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && i + 1 < text.length && text[i + 1] === "\n") {
        i += 1;
      }
      fields.push(currentField);
      const isBlankLine =
        !recordHadQuotes && fields.length === 1 && fields[0].trim() === "";
      if (!isBlankLine) {
        records.push({
          row: recordStartLine,
          fields,
          hadQuotes: recordHadQuotes,
        });
      }
      fields = [];
      currentField = "";
      fieldQuoted = false;
      recordHadQuotes = false;
      physicalLine += 1;
      recordStartLine = physicalLine;
      continue;
    }

    currentField += ch;
  }

  if (inQuotes) {
    throw apiError(
      400,
      "CSV_MALFORMED",
      "Trường đặt trong dấu nháy chưa được đóng.",
      [{ row: recordStartLine, field: "row", reason: "UNCLOSED_QUOTE" }],
    );
  }

  if (fields.length > 0 || currentField.length > 0 || recordHadQuotes) {
    fields.push(currentField);
    const isBlankLine =
      !recordHadQuotes && fields.length === 1 && fields[0].trim() === "";
    if (!isBlankLine) {
      records.push({
        row: recordStartLine,
        fields,
        hadQuotes: recordHadQuotes,
      });
    }
  }

  return records;
}

export function decodeAndValidateCsvGroups(buffer: Buffer): {
  groups: ParsedCsvOrderGroup[];
  validationErrors: CsvRowErrorDetail[];
} {
  if (buffer.byteLength > MAX_CSV_FILE_BYTES) {
    throw apiError(
      413,
      "CSV_FILE_TOO_LARGE",
      "Dung lượng file CSV vượt quá giới hạn 5 MiB.",
    );
  }

  let decodedText: string;
  try {
    const decoder = new TextDecoder("utf-8", { fatal: true });
    decodedText = decoder.decode(buffer);
  } catch {
    throw apiError(
      415,
      "CSV_ENCODING_UNSUPPORTED",
      "File CSV phải được mã hóa UTF-8 hợp lệ.",
    );
  }

  if (decodedText.startsWith("\uFEFF")) {
    decodedText = decodedText.slice(1);
  }

  const rawRecords = tokenizeCsv(decodedText);
  if (rawRecords.length === 0) {
    throwCsvValidationFailed([
      { row: 1, field: "header", reason: "MISSING_HEADER" },
    ]);
  }

  const headerRecord = rawRecords[0];
  const headerErrors: CsvRowErrorDetail[] = [];
  const headerIndexMap = new Map<CsvColumnName, number>();
  const supportedSet = new Set<string>([
    ...REQUIRED_CSV_HEADERS,
    ...OPTIONAL_CSV_HEADERS,
  ]);

  for (let idx = 0; idx < headerRecord.fields.length; idx += 1) {
    const colName = headerRecord.fields[idx].trim();
    if (!supportedSet.has(colName)) {
      headerErrors.push({
        row: headerRecord.row,
        field: "header",
        reason: "UNEXPECTED_COLUMN",
      });
      continue;
    }
    const typedCol = colName as CsvColumnName;
    if (headerIndexMap.has(typedCol)) {
      headerErrors.push({
        row: headerRecord.row,
        field: "header",
        reason: "DUPLICATE_COLUMN",
      });
      continue;
    }
    headerIndexMap.set(typedCol, idx);
  }

  for (const requiredCol of REQUIRED_CSV_HEADERS) {
    if (!headerIndexMap.has(requiredCol)) {
      headerErrors.push({
        row: headerRecord.row,
        field: "header",
        reason: "MISSING_COLUMN",
      });
    }
  }

  if (headerErrors.length > 0) {
    throwCsvValidationFailed(headerErrors);
  }

  const dataRecords = rawRecords.slice(1);
  for (const rec of dataRecords) {
    if (rec.fields.length !== headerRecord.fields.length) {
      throw apiError(
        400,
        "CSV_MALFORMED",
        "Độ rộng dòng dữ liệu CSV không khớp với số cột của header.",
        [{ row: rec.row, field: "row", reason: "WRONG_COLUMN_COUNT" }],
      );
    }
  }

  if (dataRecords.length === 0) {
    throwCsvValidationFailed([
      { row: headerRecord.row, field: "file", reason: "EMPTY_DATA_RECORDS" },
    ]);
  }

  if (dataRecords.length > MAX_CSV_DATA_RECORDS) {
    throwCsvValidationFailed([
      {
        row: dataRecords[MAX_CSV_DATA_RECORDS].row,
        field: "file",
        reason: "MAX_RECORDS_EXCEEDED",
      },
    ]);
  }

  const validationErrors: CsvRowErrorDetail[] = [];
  const orderCodeIdx = headerIndexMap.get("order_code")!;
  const recipientIdx = headerIndexMap.get("recipient_name")!;
  const recipientPhoneIdx = headerIndexMap.get("recipient_phone");
  const addressIdx = headerIndexMap.get("delivery_address")!;
  const productCodeIdx = headerIndexMap.get("product_code")!;
  const quantityIdx = headerIndexMap.get("quantity")!;

  interface IntermediateRow {
    row: number;
    order_code: string;
    order_code_valid: boolean;
    recipient_name: string;
    recipient_valid: boolean;
    recipient_phone: string | null;
    recipient_phone_valid: boolean;
    delivery_address: string;
    address_valid: boolean;
    product_code: string;
    product_code_valid: boolean;
    quantity: number;
    quantity_valid: boolean;
  }

  const parsedRows: IntermediateRow[] = [];

  for (const rec of dataRecords) {
    const rawOrderCode = rec.fields[orderCodeIdx];
    const normOrderCode = normalizeCode(rawOrderCode);
    const orderCodeValid = CODE_PATTERN.test(normOrderCode);
    if (!orderCodeValid) {
      validationErrors.push({
        row: rec.row,
        field: "order_code",
        reason: "INVALID_ORDER_CODE",
      });
    }

    const trimmedRecipient = rec.fields[recipientIdx].trim();
    const recipientValid =
      trimmedRecipient.length >= 1 && trimmedRecipient.length <= 200;
    if (!recipientValid) {
      validationErrors.push({
        row: rec.row,
        field: "recipient_name",
        reason: "INVALID_RECIPIENT_NAME",
      });
    }

    const trimmedPhone =
      recipientPhoneIdx === undefined ? null : rec.fields[recipientPhoneIdx].trim();
    const phoneValid =
      trimmedPhone === null ||
      (trimmedPhone.length <= 25 &&
        /^\+?[0-9 ()-]+$/.test(trimmedPhone) &&
        trimmedPhone.replace(/\D/g, "").length >= 7);
    if (!phoneValid) {
      validationErrors.push({
        row: rec.row,
        field: "recipient_phone",
        reason: "INVALID_RECIPIENT_PHONE",
      });
    }

    const trimmedAddress = rec.fields[addressIdx].trim();
    const addressValid =
      trimmedAddress.length >= 1 && trimmedAddress.length <= 500;
    if (!addressValid) {
      validationErrors.push({
        row: rec.row,
        field: "delivery_address",
        reason: "INVALID_DELIVERY_ADDRESS",
      });
    }

    const rawProductCode = rec.fields[productCodeIdx];
    const normProductCode = normalizeCode(rawProductCode);
    const productCodeValid = CODE_PATTERN.test(normProductCode);
    if (!productCodeValid) {
      validationErrors.push({
        row: rec.row,
        field: "product_code",
        reason: "INVALID_PRODUCT_CODE",
      });
    }

    const rawQuantity = rec.fields[quantityIdx].trim();
    let quantityValue = 0;
    let quantityValid = false;
    if (/^[0-9]+$/.test(rawQuantity)) {
      const parsedNum = Number(rawQuantity);
      if (
        Number.isSafeInteger(parsedNum) &&
        parsedNum >= 1 &&
        parsedNum <= MAX_INT32
      ) {
        quantityValue = parsedNum;
        quantityValid = true;
      }
    }
    if (!quantityValid) {
      validationErrors.push({
        row: rec.row,
        field: "quantity",
        reason: "INVALID_QUANTITY",
      });
    }

    parsedRows.push({
      row: rec.row,
      order_code: normOrderCode,
      order_code_valid: orderCodeValid,
      recipient_name: trimmedRecipient,
      recipient_valid: recipientValid,
      recipient_phone: trimmedPhone,
      recipient_phone_valid: phoneValid,
      delivery_address: trimmedAddress,
      address_valid: addressValid,
      product_code: normProductCode,
      product_code_valid: productCodeValid,
      quantity: quantityValue,
      quantity_valid: quantityValid,
    });
  }

  const groupMap = new Map<
    string,
    {
      rows: IntermediateRow[];
    }
  >();

  for (const r of parsedRows) {
    if (!r.order_code_valid) continue;
    let group = groupMap.get(r.order_code);
    if (!group) {
      group = { rows: [] };
      groupMap.set(r.order_code, group);
    }
    group.rows.push(r);
  }

  const groups: ParsedCsvOrderGroup[] = [];

  for (const [orderCode, group] of groupMap.entries()) {
    const groupRows = group.rows;
    if (groupRows.length > MAX_ORDER_ITEMS) {
      for (let idx = MAX_ORDER_ITEMS; idx < groupRows.length; idx += 1) {
        validationErrors.push({
          row: groupRows[idx].row,
          field: "order_code",
          reason: "MAX_ORDER_ITEMS_EXCEEDED",
        });
      }
    }

    const firstRow = groupRows[0];
    const hasRecipientMismatch = groupRows.some(
      (r) => r.recipient_name !== firstRow.recipient_name,
    );
    if (hasRecipientMismatch) {
      for (const r of groupRows) {
        validationErrors.push({
          row: r.row,
          field: "recipient_name",
          reason: "ORDER_RECIPIENT_MISMATCH",
        });
      }
    }

    const hasPhoneMismatch = groupRows.some(
      (r) => r.recipient_phone !== firstRow.recipient_phone,
    );
    if (hasPhoneMismatch) {
      for (const r of groupRows) {
        validationErrors.push({
          row: r.row,
          field: "recipient_phone",
          reason: "ORDER_RECIPIENT_PHONE_MISMATCH",
        });
      }
    }

    const hasAddressMismatch = groupRows.some(
      (r) => r.delivery_address !== firstRow.delivery_address,
    );
    if (hasAddressMismatch) {
      for (const r of groupRows) {
        validationErrors.push({
          row: r.row,
          field: "delivery_address",
          reason: "ORDER_ADDRESS_MISMATCH",
        });
      }
    }

    const seenProducts = new Set<string>();
    for (const r of groupRows) {
      if (!r.product_code_valid) continue;
      if (seenProducts.has(r.product_code)) {
        validationErrors.push({
          row: r.row,
          field: "product_code",
          reason: "DUPLICATE_ORDER_PRODUCT",
        });
      } else {
        seenProducts.add(r.product_code);
      }
    }

    groups.push({
      order_code: orderCode,
      recipient_name: firstRow.recipient_name,
      recipient_phone: firstRow.recipient_phone,
      delivery_address: firstRow.delivery_address,
      first_row: firstRow.row,
      rows: groupRows.map((r) => r.row),
      items: groupRows.map((r) => ({
        row: r.row,
        product_code: r.product_code,
        quantity: r.quantity,
      })),
    });
  }

  return { groups, validationErrors };
}
