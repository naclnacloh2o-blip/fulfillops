import { randomUUID } from "node:crypto";
import type { DatabaseService } from "../../database/database.service";
import { CODE_PATTERN } from "./orders.validation";
import type {
  CsvImportSuccessResponse,
  CsvRowErrorDetail,
} from "./orders.types";
import {
  decodeAndValidateCsvGroups,
  throwCsvErrors,
  throwCsvValidationFailed,
  type ParsedCsvOrderGroup,
} from "./csv-import.parser";
import {
  computeTotalVndString,
  isUniqueConstraintError,
  snapshotOrderItem,
  writeAuditLog,
} from "./order-write";

function throwCsvDuplicateOrders(
  allErrors: readonly CsvRowErrorDetail[],
): never {
  throwCsvErrors(
    409,
    "ORDER_CODE_DUPLICATE",
    "Mã đơn trong file CSV đã tồn tại trong hệ thống.",
    allErrors,
  );
}

function csvOrderConflicts(
  groups: readonly ParsedCsvOrderGroup[],
  existing: readonly { orderCode: string }[],
) {
  const codes = new Set(existing.map((row) => row.orderCode));
  return groups
    .filter((group) => codes.has(group.order_code))
    .map((group) => ({
      row: group.first_row,
      field: "order_code",
      reason: "ORDER_CODE_DUPLICATE",
    }));
}

const CSV_IMPORT_TRANSACTION_TIMEOUT_MS = 30_000;

export async function importCsvOrderBatch(
  database: DatabaseService,
  userId: string,
  fileBuffer: Buffer,
): Promise<CsvImportSuccessResponse> {
  const { groups, validationErrors } = decodeAndValidateCsvGroups(fileBuffer);
  const allValidationErrors: CsvRowErrorDetail[] = [...validationErrors];

  const allProductCodes = Array.from(
    new Set(groups.flatMap((g) => g.items.map((item) => item.product_code))),
  ).filter((code) => CODE_PATTERN.test(code));

  const allOrderCodes = groups.map((g) => g.order_code);

  const [products, existingOrders] = await Promise.all([
    allProductCodes.length > 0
      ? database.product.findMany({
          where: { productCode: { in: allProductCodes } },
        })
      : Promise.resolve([]),
    allOrderCodes.length > 0
      ? database.order.findMany({
          where: { orderCode: { in: allOrderCodes } },
          select: { orderCode: true },
        })
      : Promise.resolve([]),
  ]);

  const productByCode = new Map(products.map((p) => [p.productCode, p]));
  for (const group of groups) {
    for (const item of group.items) {
      if (!CODE_PATTERN.test(item.product_code)) continue;
      const product = productByCode.get(item.product_code);
      if (!product) {
        allValidationErrors.push({
          row: item.row,
          field: "product_code",
          reason: "PRODUCT_NOT_FOUND",
        });
      } else if (!product.active) {
        allValidationErrors.push({
          row: item.row,
          field: "product_code",
          reason: "PRODUCT_INACTIVE",
        });
      }
    }
  }

  if (allValidationErrors.length > 0) {
    allValidationErrors.sort((a, b) => a.row - b.row);
    throwCsvValidationFailed(allValidationErrors);
  }

  const duplicateOrderErrors = csvOrderConflicts(groups, existingOrders);

  if (duplicateOrderErrors.length > 0) {
    throwCsvDuplicateOrders(duplicateOrderErrors);
  }

  let createdOrderCount = 0;
  let createdItemCount = 0;
  const importBatchId = randomUUID();

  try {
    await database.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM "products" WHERE product_code = ANY(${allProductCodes}::text[]) ORDER BY id FOR SHARE`;
        const lockedProducts = await tx.product.findMany({
          where: { productCode: { in: allProductCodes } },
        });
        const lockedProductByCode = new Map(
          lockedProducts.map((product) => [product.productCode, product]),
        );
        const activeRaceErrors: CsvRowErrorDetail[] = [];
        for (const group of groups) {
          for (const item of group.items) {
            const product = lockedProductByCode.get(item.product_code);
            if (!product) {
              activeRaceErrors.push({
                row: item.row,
                field: "product_code",
                reason: "PRODUCT_NOT_FOUND",
              });
            } else if (!product.active) {
              activeRaceErrors.push({
                row: item.row,
                field: "product_code",
                reason: "PRODUCT_INACTIVE",
              });
            }
          }
        }
        if (activeRaceErrors.length > 0) {
          activeRaceErrors.sort((a, b) => a.row - b.row);
          throwCsvValidationFailed(activeRaceErrors);
        }

        const orderRows = [];
        const itemRows = [];
        for (const group of groups) {
          const createItemsData = group.items.map((item) => {
            const product = lockedProductByCode.get(item.product_code)!;
            return snapshotOrderItem(product, item.quantity);
          });
          const orderId = randomUUID();
          orderRows.push({
            id: orderId,
            orderCode: group.order_code,
            recipientName: group.recipient_name,
            recipientPhone: group.recipient_phone,
            deliveryAddress: group.delivery_address,
            status: "DRAFT" as const,
            source: "CSV_IMPORT" as const,
            importBatchId,
            itemTypeCount: createItemsData.length,
            orderTotalVnd: computeTotalVndString(createItemsData),
            createdById: userId,
            updatedById: userId,
          });
          itemRows.push(...createItemsData.map((item) => ({
            id: randomUUID(),
            orderId,
            ...item,
          })));
          createdOrderCount += 1;
          createdItemCount += group.items.length;
        }
        await tx.order.createMany({ data: orderRows });
        await tx.orderItem.createMany({ data: itemRows });

        await writeAuditLog(tx, {
          actorId: userId,
          action: "CSV_IMPORT_COMPLETED",
          entityType: "IMPORT_BATCH",
          entityId: importBatchId,
          afterState: {
            created_order_count: createdOrderCount,
            created_item_count: createdItemCount,
            status: "DRAFT",
          },
        });
      },
      { timeout: CSV_IMPORT_TRANSACTION_TIMEOUT_MS },
    );
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      const currentOrders = await database.order.findMany({
        where: { orderCode: { in: allOrderCodes } },
        select: { orderCode: true },
      });
      const conflicts = csvOrderConflicts(groups, currentOrders);
      if (conflicts.length > 0) throwCsvDuplicateOrders(conflicts);
    }
    throw error;
  }

  return {
    created_order_count: createdOrderCount,
    created_item_count: createdItemCount,
    import_batch_id: importBatchId,
    status: "DRAFT",
  };
}
