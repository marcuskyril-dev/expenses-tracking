const NTUC_PATTERN = /\b(ntuc|fairprice|fair price)\b/i;

export function normalizeStoreName(raw: string | null | undefined): string | null {
  if (!raw) return null;

  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (NTUC_PATTERN.test(trimmed)) {
    return "NTUC";
  }

  const firstSegment = trimmed.split(/[,\n|]/)[0]?.trim() ?? trimmed;
  if (firstSegment.length <= 24) {
    return firstSegment;
  }

  return firstSegment.slice(0, 24).trim();
}
