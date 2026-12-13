export function parsePagination(
  input: { page?: unknown; limit?: unknown },
  defaultLimit: number,
  maxLimit: number
) {
  const { page = "1", limit = String(defaultLimit) } = input;
  const positive = (value: unknown) => typeof value === "string" && /^[1-9]\d*$/.test(value);
  if (!positive(page) || !positive(limit) || Number(limit) > maxLimit) return null;

  const offset = (Number(page) - 1) * Number(limit);
  if (!Number.isSafeInteger(offset + Number(limit))) return null;
  return { page: Number(page), limit: Number(limit), offset };
}
