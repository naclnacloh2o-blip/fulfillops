const TIMESTAMP =
  /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;

export function parseIsoInstant(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  const timestamp = value.trim();
  if (!TIMESTAMP.test(timestamp)) return null;

  const calendarDate = timestamp.slice(0, 10);
  const midnight = new Date(calendarDate + "T00:00:00Z");
  const instant = new Date(timestamp);
  if (
    !Number.isFinite(midnight.getTime()) ||
    !Number.isFinite(instant.getTime())
  )
    return null;
  return midnight.toISOString().slice(0, 10) === calendarDate ? instant : null;
}
