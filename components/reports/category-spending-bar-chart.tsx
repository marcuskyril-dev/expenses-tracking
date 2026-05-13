"use client";

import type { MonthlySummaryCategoryRow } from "@/lib/supabase/reports";
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  LinearScale,
  Tooltip,
  type ChartOptions,
} from "chart.js";
import { Bar } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

function formatMoney(value: string) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "$0.00";
  return `$${n.toFixed(2)}`;
}

function fillWithAlpha(color: string, alpha: number): string {
  const hex = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(color.trim());
  if (!hex) return color;
  const r = Number.parseInt(hex[1], 16);
  const g = Number.parseInt(hex[2], 16);
  const b = Number.parseInt(hex[3], 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

type CategorySpendingBarChartProps = {
  rows: MonthlySummaryCategoryRow[];
};

export function CategorySpendingBarChart({ rows }: CategorySpendingBarChartProps) {
  const labels = rows.map((r) => `${r.icon} ${r.name}`);
  const values = rows.map((r) => Number(r.subtotal));
  const colors = rows.map((r) => r.color);

  const chartData = {
    labels,
    datasets: [
      {
        data: values,
        backgroundColor: colors.map((c) => fillWithAlpha(c, 0.75)),
        borderColor: colors,
        borderWidth: 1,
        borderRadius: 4,
        maxBarThickness: 28,
      },
    ],
  };

  const options: ChartOptions<"bar"> = {
    indexAxis: "y",
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const row = rows[ctx.dataIndex];
            return row ? formatMoney(row.subtotal) : "";
          },
        },
      },
    },
    scales: {
      x: {
        beginAtZero: true,
        grid: { color: "rgba(140, 112, 111, 0.2)" },
        ticks: {
          font: { family: "var(--font-dm-sans), system-ui, sans-serif", size: 11 },
          color: "#584140",
          callback(value) {
            const n = Number(value);
            if (!Number.isFinite(n)) return "";
            if (n >= 1000) return `$${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}k`;
            return `$${n.toFixed(0)}`;
          },
        },
      },
      y: {
        reverse: true,
        grid: { display: false },
        ticks: {
          font: { family: "var(--font-dm-sans), system-ui, sans-serif", size: 12 },
          color: "#251818",
          autoSkip: false,
        },
      },
    },
  };

  const heightPx = Math.min(560, Math.max(160, rows.length * 40 + 56));

  return (
    <div
      className="w-full"
      style={{ height: heightPx }}
      role="img"
      aria-label="Spending by category"
    >
      <Bar data={chartData} options={options} />
    </div>
  );
}
