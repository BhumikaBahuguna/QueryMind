"use client";

import { useState, useMemo, useCallback, useRef } from "react";
import {
  BarChart, Bar,
  LineChart, Line,
  AreaChart, Area,
  PieChart, Pie, Cell,
  ComposedChart,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer,
} from "recharts";
import { BarChart3, TrendingUp, Layers, Circle, GitMerge, Download, X } from "lucide-react";
import { useToast } from "@/components/ui/Toast";

/* ─── Types ───────────────────────────────────────────────────────────────── */

interface ChartViewProps {
  columns: string[];
  rows: Record<string, unknown>[];
  sql: string;
  title?: string;
  insight?: string;
  titleLoading?: boolean;
  onClose: () => void;
}

type ChartType = "bar" | "line" | "area" | "donut" | "composed";

interface ChartAnalysis {
  type: ChartType;
  x: string;
  y: string[];
}

/* ─── Constants ───────────────────────────────────────────────────────────── */

const CHART_COLORS = [
  "#00d4aa", // Electric teal — always first
  "#7c3aed", // Deep purple
  "#f59e0b", // Amber
  "#ef4444", // Red
  "#3b82f6", // Blue
  "#10b981", // Emerald
];

const CHART_TYPE_CONFIG: Record<ChartType, { label: string; icon: typeof BarChart3 }> = {
  bar:      { label: "Bar",      icon: BarChart3 },
  line:     { label: "Line",     icon: TrendingUp },
  area:     { label: "Area",     icon: Layers },
  donut:    { label: "Donut",    icon: Circle },
  composed: { label: "Composed", icon: GitMerge },
};

/* ─── Data Analysis ───────────────────────────────────────────────────────── */

function analyzeDataForChart(
  columns: string[],
  rows: Record<string, unknown>[]
): ChartAnalysis {
  const numericColumns = columns.filter((col) =>
    rows.every((r) => r[col] !== null && !isNaN(Number(r[col])))
  );
  const categoricalColumns = columns.filter(
    (col) => !numericColumns.includes(col)
  );

  if (categoricalColumns.length === 1 && numericColumns.length === 1) {
    return { type: "bar", x: categoricalColumns[0], y: numericColumns };
  }
  if (categoricalColumns.length === 0 && numericColumns.length >= 2) {
    return { type: "line", x: columns[0], y: numericColumns.slice(1) };
  }
  if (categoricalColumns.length === 1 && numericColumns.length >= 2) {
    return { type: "composed", x: categoricalColumns[0], y: numericColumns };
  }
  if (numericColumns.length === 1 && rows.length <= 8) {
    return { type: "donut", x: categoricalColumns[0] || columns[0], y: [numericColumns[0]] };
  }
  return { type: "bar", x: columns[0], y: numericColumns };
}

/** Determine which chart types are valid for the current data shape. */
function getAvailableChartTypes(
  columns: string[],
  rows: Record<string, unknown>[]
): ChartType[] {
  const numericColumns = columns.filter((col) =>
    rows.every((r) => r[col] !== null && !isNaN(Number(r[col])))
  );
  const categoricalColumns = columns.filter(
    (col) => !numericColumns.includes(col)
  );

  const types: ChartType[] = [];

  // Bar: always available with 1+ numeric
  if (numericColumns.length >= 1) types.push("bar");

  // Line: available when x-axis is sequential (dates, months, years, numbers)
  const xCol = categoricalColumns[0] || columns[0];
  const isSequential =
    /date|month|year|period|quarter|week|time/i.test(xCol) ||
    rows.every((r) => !isNaN(Number(r[xCol])));
  if (isSequential && numericColumns.length >= 1) {
    types.push("line");
    types.push("area");
  }

  // Donut: exactly 1 categorical, 1 numeric, ≤8 rows
  if (categoricalColumns.length >= 1 && numericColumns.length >= 1 && rows.length <= 8) {
    types.push("donut");
  }

  // Composed: 2+ numeric columns
  if (numericColumns.length >= 2) types.push("composed");

  return types;
}

/* ─── Custom Tooltip ──────────────────────────────────────────────────────── */

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div
      style={{
        background: "#111118",
        border: "0.5px solid #2a2a3a",
        borderRadius: "8px",
        padding: "10px 14px",
        boxShadow: "0 4px 24px rgba(0,0,0,0.4)",
      }}
    >
      <p
        style={{
          color: "#8888aa",
          fontSize: "11px",
          fontFamily: "Geist Mono, monospace",
          margin: "0 0 6px 0",
        }}
      >
        {label}
      </p>
      {payload.map((entry: any, i: number) => (
        <p
          key={i}
          style={{
            color: entry.color,
            fontSize: "13px",
            fontWeight: 500,
            fontFamily: "Geist Mono, monospace",
            margin: "2px 0",
          }}
        >
          {entry.name}:{" "}
          {typeof entry.value === "number"
            ? entry.value.toLocaleString()
            : entry.value}
        </p>
      ))}
    </div>
  );
};

/* ─── Axis Formatter ──────────────────────────────────────────────────────── */

const formatYAxis = (value: number) => {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return value.toString();
};

/* ─── Component ───────────────────────────────────────────────────────────── */

export default function ChartView({
  columns,
  rows,
  sql,
  title,
  insight,
  titleLoading = false,
  onClose,
}: ChartViewProps) {
  const { error: showError } = useToast();

  const analysis = useMemo(() => analyzeDataForChart(columns, rows), [columns, rows]);
  const availableTypes = useMemo(() => getAvailableChartTypes(columns, rows), [columns, rows]);
  const [activeType, setActiveType] = useState<ChartType>(analysis.type);
  const [transitioning, setTransitioning] = useState(false);
  const chartContainerRef = useRef<HTMLDivElement>(null);

  // Coerce numeric values for Recharts
  const chartData = useMemo(() => {
    return rows.map((row) => {
      const entry: Record<string, unknown> = {};
      columns.forEach((col) => {
        const val = row[col];
        if (analysis.y.includes(col) || (activeType !== "donut" && col === analysis.x && !isNaN(Number(val)))) {
          entry[col] = Number(val);
        } else {
          entry[col] = val;
        }
      });
      return entry;
    });
  }, [rows, columns, analysis, activeType]);

  // Pie/donut data shape
  const pieData = useMemo(() => {
    if (activeType !== "donut") return [];
    return rows.map((row, i) => ({
      name: String(row[analysis.x] ?? `Item ${i + 1}`),
      value: Number(row[analysis.y[0]]) || 0,
    }));
  }, [rows, analysis, activeType]);

  /* ─── Chart type switch with transition ─────────────────────────── */

  const switchType = useCallback(
    (type: ChartType) => {
      if (type === activeType) return;
      setTransitioning(true);
      setTimeout(() => {
        setActiveType(type);
        setTimeout(() => setTransitioning(false), 50);
      }, 150);
    },
    [activeType]
  );

  /* ─── PNG download via html2canvas ──────────────────────────────── */

  const downloadChart = useCallback(async () => {
    const el = document.getElementById("querymind-chart-container");
    if (!el) return;
    try {
      const html2canvas = (await import("html2canvas")).default;
      const canvas = await html2canvas(el, {
        backgroundColor: "#1a1a24",
        scale: 2,
        useCORS: true,
        allowTaint: true,
      });
      const link = document.createElement("a");
      link.download = `querymind-chart-${Date.now()}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } catch {
      showError("Chart download failed. Try again.");
    }
  }, [showError]);

  /* ─── Shared axis/grid props ────────────────────────────────────── */

  const gridProps = {
    strokeDasharray: "3 3",
    stroke: "#2a2a3a",
    vertical: false,
  };

  const xAxisProps = {
    dataKey: analysis.x,
    tick: { fill: "#8888aa", fontSize: 12, fontFamily: "Geist Mono, monospace" } as any,
    axisLine: { stroke: "#2a2a3a" },
    tickLine: false as const,
  };

  const yAxisProps = {
    tick: { fill: "#8888aa", fontSize: 12, fontFamily: "Geist Mono, monospace" } as any,
    axisLine: false as const,
    tickLine: false as const,
    tickFormatter: formatYAxis,
  };

  const legendProps = {
    wrapperStyle: {
      color: "#8888aa",
      fontSize: "12px",
      fontFamily: "Geist, sans-serif",
      paddingTop: "16px",
    },
  };

  /* ─── Render chart by type ──────────────────────────────────────── */

  const renderChart = () => {
    switch (activeType) {
      case "bar":
        return (
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={chartData}>
              <CartesianGrid {...gridProps} />
              <XAxis {...xAxisProps} />
              <YAxis {...yAxisProps} />
              <Tooltip content={<CustomTooltip />} />
              <Legend {...legendProps} />
              {analysis.y.map((yKey, i) => (
                <Bar
                  key={yKey}
                  dataKey={yKey}
                  fill={CHART_COLORS[i % CHART_COLORS.length]}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={60}
                  animationDuration={600}
                  animationEasing="ease-out"
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        );

      case "line":
        return (
          <ResponsiveContainer width="100%" height={320}>
            <LineChart data={chartData}>
              <CartesianGrid {...gridProps} />
              <XAxis {...xAxisProps} />
              <YAxis {...yAxisProps} />
              <Tooltip content={<CustomTooltip />} />
              <Legend {...legendProps} />
              {analysis.y.map((yKey, i) => (
                <Line
                  key={yKey}
                  type="monotone"
                  dataKey={yKey}
                  stroke={CHART_COLORS[i % CHART_COLORS.length]}
                  strokeWidth={2}
                  dot={{ fill: CHART_COLORS[i % CHART_COLORS.length], r: 4, strokeWidth: 0 }}
                  activeDot={{ r: 6, strokeWidth: 0 }}
                  animationDuration={600}
                  animationEasing="ease-out"
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        );

      case "area":
        return (
          <ResponsiveContainer width="100%" height={320}>
            <AreaChart data={chartData}>
              <CartesianGrid {...gridProps} />
              <XAxis {...xAxisProps} />
              <YAxis {...yAxisProps} />
              <Tooltip content={<CustomTooltip />} />
              <Legend {...legendProps} />
              {analysis.y.map((yKey, i) => (
                <Area
                  key={yKey}
                  type="monotone"
                  dataKey={yKey}
                  stroke={CHART_COLORS[i % CHART_COLORS.length]}
                  strokeWidth={2}
                  fill={CHART_COLORS[i % CHART_COLORS.length]}
                  fillOpacity={0.1}
                  dot={false}
                  activeDot={{ r: 5, strokeWidth: 0 }}
                  animationDuration={600}
                  animationEasing="ease-out"
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        );

      case "donut":
        return (
          <ResponsiveContainer width="100%" height={320}>
            <PieChart>
              <Pie
                data={pieData}
                cx="50%"
                cy="50%"
                innerRadius="55%"
                outerRadius="75%"
                paddingAngle={3}
                dataKey="value"
                animationDuration={600}
                animationEasing="ease-out"
              >
                {pieData.map((_, index) => (
                  <Cell
                    key={index}
                    fill={CHART_COLORS[index % CHART_COLORS.length]}
                    strokeWidth={0}
                  />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
              <Legend {...legendProps} />
            </PieChart>
          </ResponsiveContainer>
        );

      case "composed":
        return (
          <ResponsiveContainer width="100%" height={320}>
            <ComposedChart data={chartData}>
              <CartesianGrid {...gridProps} />
              <XAxis {...xAxisProps} />
              <YAxis {...yAxisProps} />
              <Tooltip content={<CustomTooltip />} />
              <Legend {...legendProps} />
              {/* First numeric series → Bar */}
              <Bar
                dataKey={analysis.y[0]}
                fill={CHART_COLORS[0]}
                radius={[4, 4, 0, 0]}
                maxBarSize={60}
                animationDuration={600}
                animationEasing="ease-out"
              />
              {/* Subsequent numeric series → Line overlays */}
              {analysis.y.slice(1).map((yKey, i) => (
                <Line
                  key={yKey}
                  type="monotone"
                  dataKey={yKey}
                  stroke={CHART_COLORS[(i + 1) % CHART_COLORS.length]}
                  strokeWidth={2}
                  dot={{ fill: CHART_COLORS[(i + 1) % CHART_COLORS.length], r: 4, strokeWidth: 0 }}
                  activeDot={{ r: 6, strokeWidth: 0 }}
                  animationDuration={600}
                  animationEasing="ease-out"
                />
              ))}
            </ComposedChart>
          </ResponsiveContainer>
        );
    }
  };

  return (
    <div
      id="querymind-chart-container"
      ref={chartContainerRef}
      style={{
        background: "#1a1a24",
        border: "0.5px solid #2a2a3a",
        borderRadius: "12px",
        padding: "24px",
      }}
    >
      {/* ─── Title ──────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex-1 min-w-0">
          {titleLoading ? (
            <div className="h-5 w-48 rounded animate-skeleton" />
          ) : (
            <h3
              className="text-sm font-medium text-[var(--text-primary)] truncate"
              style={{ fontFamily: "Geist, sans-serif" }}
            >
              {title || "Chart"}
            </h3>
          )}
        </div>

        <button
          onClick={onClose}
          className={[
            "p-1.5 rounded-[var(--radius-sm)]",
            "text-[var(--text-muted)]",
            "hover:text-[var(--text-primary)]",
            "hover:bg-[var(--bg-elevated)]",
            "transition-colors duration-[var(--transition-fast)]",
            "cursor-pointer ml-3",
          ].join(" ")}
          aria-label="Close chart"
        >
          <X size={16} />
        </button>
      </div>

      {/* ─── Chart Type Switcher Tabs ───────────────────────────────── */}
      <div className="flex items-center gap-1 mb-4">
        {availableTypes.map((type) => {
          const config = CHART_TYPE_CONFIG[type];
          const Icon = config.icon;
          const isActive = type === activeType;
          return (
            <button
              key={type}
              onClick={() => switchType(type)}
              className={[
                "px-3 py-1 text-xs font-medium",
                "rounded-[var(--radius-sm)]",
                "transition-colors duration-[var(--transition-fast)]",
                "cursor-pointer flex items-center gap-1.5",
                isActive
                  ? "bg-[var(--accent-primary-muted)] text-[var(--accent-primary)] border border-[var(--accent-primary)]"
                  : "bg-[var(--bg-elevated)] text-[var(--text-muted)] border border-transparent hover:text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]",
              ].join(" ")}
            >
              <Icon size={12} />
              {config.label}
            </button>
          );
        })}
      </div>

      {/* ─── Chart ──────────────────────────────────────────────────── */}
      <div
        className="transition-opacity"
        style={{
          opacity: transitioning ? 0 : 1,
          transitionDuration: transitioning ? "150ms" : "300ms",
        }}
      >
        {renderChart()}
      </div>

      {/* ─── Insight ────────────────────────────────────────────────── */}
      <div className="mt-4">
        {titleLoading ? (
          <div className="h-4 w-3/4 rounded animate-skeleton" />
        ) : insight ? (
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            💡 {insight}
          </p>
        ) : null}
      </div>

      {/* ─── Footer ─────────────────────────────────────────────────── */}
      <div className="flex items-center justify-end gap-2 mt-4 pt-3 border-t border-[#2a2a3a]">
        <button
          onClick={downloadChart}
          className={[
            "flex items-center gap-1.5 px-3 py-1.5",
            "text-xs font-medium",
            "rounded-[var(--radius-md)]",
            "border border-[var(--border-default)]",
            "bg-[var(--bg-elevated)]",
            "transition-all duration-[var(--transition-fast)]",
            "cursor-pointer",
            "text-[var(--text-secondary)]",
            "hover:text-[var(--text-primary)]",
            "hover:bg-[var(--bg-hover)]",
          ].join(" ")}
        >
          <Download size={13} />
          Download PNG
        </button>
      </div>
    </div>
  );
}

export { analyzeDataForChart, getAvailableChartTypes };
export type { ChartType, ChartAnalysis, ChartViewProps };
