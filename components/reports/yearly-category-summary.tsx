import type { YearlyCategorySummaryRow } from "@/lib/supabase/reports";
import { CategorySpendingBarChart } from "@/components/reports/category-spending-bar-chart";

function formatMoney(value: string) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "$0.00";
  return `$${n.toFixed(2)}`;
}

function formatPercent(part: number, whole: number) {
  if (whole <= 0) return "0%";
  return `${((part / whole) * 100).toFixed(1)}%`;
}

type YearlyCategorySummaryProps = {
  rows: YearlyCategorySummaryRow[];
  year: number;
  isCurrentYear: boolean;
};

export function YearlyCategorySummary({
  rows,
  year,
  isCurrentYear,
}: YearlyCategorySummaryProps) {
  if (rows.length === 0) {
    return (
      <div className="text-sm text-on-surface-variant">
        No categorized items {isCurrentYear ? "this year yet" : `in ${year}`}.
      </div>
    );
  }

  const totalSpend = rows.reduce((sum, row) => sum + Number(row.subtotal), 0);
  const topBySpend = rows[0];
  const topByLineItems = rows
    .slice()
    .sort((a, b) => b.line_item_count - a.line_item_count)[0];
  const chartRows = rows.slice(0, 5).map((row) => ({
    category_id: row.category_id,
    name: row.name,
    color: row.color,
    icon: row.icon,
    subtotal: row.subtotal,
  }));

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-outline-variant bg-surface-container-low px-4 py-4">
        <div className="text-xs text-on-surface-variant">
          Top category by spend
        </div>
        <div className="mt-2 flex items-start justify-between gap-4">
          <div>
            <div className="font-label text-lg font-bold text-on-surface">
              {topBySpend.icon} {topBySpend.name}
            </div>
            <div className="mt-1 text-sm text-on-surface-variant">
              {formatMoney(topBySpend.subtotal)} of household spend
            </div>
          </div>
          <div className="font-label text-sm font-bold text-on-surface">
            {formatPercent(Number(topBySpend.subtotal), totalSpend)}
          </div>
        </div>
        {topByLineItems && topByLineItems.category_id !== topBySpend.category_id ? (
          <div className="mt-3 text-sm text-on-surface-variant">
            Most line items: {topByLineItems.icon} {topByLineItems.name} (
            {topByLineItems.line_item_count})
          </div>
        ) : null}
      </div>

      <div>
        <div className="font-label text-sm font-bold text-on-surface">Top categories</div>
        <div className="mt-4">
          <CategorySpendingBarChart rows={chartRows} />
        </div>
      </div>
    </div>
  );
}
