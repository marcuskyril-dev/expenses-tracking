"use client";

import type { MonthlySummaryPayerRow } from "@/lib/supabase/reports";
import {
  ArcElement,
  Chart as ChartJS,
  Legend,
  Tooltip,
  type ChartOptions,
} from "chart.js";
import { Pie } from "react-chartjs-2";

ChartJS.register(ArcElement, Tooltip, Legend);

const SLICE_COLORS = [
  "#ae2f34",
  "#006a65",
  "#006c48",
  "#8c1520",
  "#00504c",
  "#005236",
  "#584140",
  "#8c706f",
];

function formatMoney(value: string) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "$0.00";
  return `$${n.toFixed(2)}`;
}

type PayerSharePieChartProps = {
  rows: MonthlySummaryPayerRow[];
};

export function PayerSharePieChart({ rows }: PayerSharePieChartProps) {
  const total = rows.reduce((sum, r) => {
    const n = Number(r.subtotal);
    return sum + (Number.isFinite(n) ? n : 0);
  }, 0);

  const chartData = {
    labels: rows.map((r) => r.display_name),
    datasets: [
      {
        data: rows.map((r) => Number(r.subtotal)),
        backgroundColor: rows.map((_, i) => SLICE_COLORS[i % SLICE_COLORS.length]),
        borderColor: "#fff8f7",
        borderWidth: 2,
        hoverOffset: 6,
      },
    ],
  };

  const options: ChartOptions<"pie"> = {
    responsive: true,
    maintainAspectRatio: true,
    aspectRatio: 1,
    plugins: {
      legend: {
        position: "bottom",
        labels: {
          boxWidth: 12,
          boxHeight: 12,
          padding: 12,
          font: { family: "var(--font-dm-sans), system-ui, sans-serif", size: 12 },
          color: "#251818",
        },
      },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const row = rows[ctx.dataIndex];
            if (!row) return "";
            const amount = Number(row.subtotal);
            const pct = total > 0 && Number.isFinite(amount) ? (amount / total) * 100 : 0;
            return `${formatMoney(row.subtotal)} (${pct.toFixed(1)}%)`;
          },
        },
      },
    },
  };

  return (
    <div
      className="mx-auto w-full max-w-[280px]"
      role="img"
      aria-label="Share of spending by payer"
    >
      <Pie data={chartData} options={options} />
    </div>
  );
}
