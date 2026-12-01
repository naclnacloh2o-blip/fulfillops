import { apiError } from "../auth/api-error";

export const isCarrierMode = () => process.env.FULFILLOPS_CARRIER_MODE === "1";

export function requireCarrierMode() {
  if (!isCarrierMode())
    throw apiError(
      404,
      "CARRIER_MODE_DISABLED",
      "Luồng đối tác chưa được bật.",
    );
}

export function requireLegacyWrites() {
  if (isCarrierMode())
    throw apiError(
      409,
      "LEGACY_READ_ONLY",
      "Nghiệp vụ cũ chỉ còn tra cứu lịch sử.",
    );
}

export function deliveryRetryLimit() {
  const raw = process.env.MAX_DELIVERY_RETRIES ?? "2";
  if (!/^(?:[0-9]|10)$/.test(raw))
    throw new Error("MAX_DELIVERY_RETRIES phải là số nguyên từ 0 đến 10.");
  return Number(raw);
}
