import Link from "next/link";
import { formatYearMonthLabel, toYearMonthParam } from "@/lib/utils/month";
import { Card } from "../ui/card";
import { ChevronRight } from "lucide-react";

export type DashboardMonthSpendRowProps = {
  year: number;
  month: number;
  total: string;
  error?: string | null;
};

export function DashboardMonthSpendRow({
  year,
  month,
  total,
  error,
}: DashboardMonthSpendRowProps) {
  const label = formatYearMonthLabel(year, month).toUpperCase();
  const reportsHref = `/reports?month=${toYearMonthParam(year, month)}`;

  return (
    <Link
      href={reportsHref}
      className="group block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-on-primary-container focus-visible:ring-offset-2"
      aria-label={`View reports for ${formatYearMonthLabel(year, month)}`}
    >
      <Card className="relative overflow-hidden bg-linear-to-br from-primary-container to-primary-container/70 p-4! transition-opacity hover:opacity-95">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-2">
            <div className="text-xs font-label font-bold tracking-wider text-on-primary-container/80">
              {label}
            </div>
            <div className="font-display text-3xl font-bold text-on-primary sm:text-4xl">
              ${total}
            </div>
            {error ? (
              <div className="text-xs text-on-primary-container/80">{error}</div>
            ) : null}
          </div>
          <ChevronRight
            className="mt-0.5 h-4 w-4 shrink-0 text-white group-hover:text-on-primary-container"
            aria-hidden="true"
          />
        </div>
      </Card>
    </Link>
  );
}
