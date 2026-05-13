"use client";

import type { YearlyMonthTotalRow } from "@/lib/supabase/reports";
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

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatMoney(value: string) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "$0.00";
  return `$${n.toFixed(2)}`;
}

type YearlySpendingChartProps = {
  rows: YearlyMonthTotalRow[];
};

export function YearlySpendingChart({ rows }: YearlySpendingChartProps) {
  const labels = rows.map((row) => MONTH_LABELS[row.month - 1] ?? String(row.month));
  const values = rows.map((row) => Number(row.total));

  const chartData = {
    labels,
    datasets: [
      {
        data: values,
        backgroundColor: "rgba(140, 112, 111, 0.75)",
        borderColor: "#8c706f",
        borderWidth: 1,
        borderRadius: 4,
        maxBarThickness: 40,
      },
    ],
  };

  const options: ChartOptions<"bar"> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const row = rows[ctx.dataIndex];
            return row ? formatMoney(row.total) : "";
          },
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: {
          font: { family: "var(--font-dm-sans), system-ui, sans-serif", size: 11 },
          color: "#251818",
        },
      },
      y: {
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
    },
  };

  return (
    <div
      className="w-full"
      style={{ height: 280 }}
      role="img"
      aria-label="Spending by month"
    >
      <Bar data={chartData} options={options} />
    </div>
  );
}
