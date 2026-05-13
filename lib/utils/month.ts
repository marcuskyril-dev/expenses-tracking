const YEAR_MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function parseYearMonth(
  input: string | null | undefined,
): { year: number; month: number } | null {
  if (!input) return null;
  const match = YEAR_MONTH_RE.exec(input);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!Number.isInteger(year) || !Number.isInteger(month)) return null;
  return { year, month };
}

export function toYearMonthParam(year: number, month: number): string {
  const mm = String(month).padStart(2, "0");
  return `${year}-${mm}`;
}

export function formatYearMonthLabel(year: number, month: number): string {
  const d = new Date(Date.UTC(year, month - 1, 1));
  return d.toLocaleString(undefined, { month: "long", year: "numeric" });
}

export function prevYearMonth(year: number, month: number): { year: number; month: number } {
  if (month === 1) return { year: year - 1, month: 12 };
  return { year, month: month - 1 };
}

export function nextYearMonth(year: number, month: number): { year: number; month: number } {
  if (month === 12) return { year: year + 1, month: 1 };
  return { year, month: month + 1 };
}

export function currentYearMonth(): { year: number; month: number } {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

const YEAR_RE = /^(\d{4})$/;

export function parseYear(input: string | null | undefined): number | null {
  if (!input) return null;
  const match = YEAR_RE.exec(input);
  if (!match) return null;
  const year = Number(match[1]);
  if (!Number.isInteger(year) || year < 2000 || year > 2100) return null;
  return year;
}

export function currentYear(): number {
  return new Date().getFullYear();
}

export function prevYear(year: number): number {
  return year - 1;
}

export function nextYear(year: number): number {
  return year + 1;
}

