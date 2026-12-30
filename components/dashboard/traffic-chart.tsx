"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DailyPoint } from "@/lib/analytics/types";
import { compactNumber, formatNumber, formatShortDate } from "@/lib/format";

interface TooltipEntry {
  name?: string;
  value?: number | string;
  color?: string;
  dataKey?: string | number;
}

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string | number;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-xl border border-white/12 bg-[#0a101c]/95 px-3.5 py-2.5 shadow-2xl shadow-black/60 backdrop-blur">
      <div className="text-[11px] font-medium text-slate-400">
        {formatShortDate(String(label ?? ""), "en")}
      </div>
      <div className="mt-2 space-y-1.5">
        {payload.map((entry) => (
          <div key={String(entry.dataKey)} className="flex items-center gap-2 text-xs">
            <span
              className="size-2 rounded-full"
              style={{ backgroundColor: entry.color ?? "#6ea8ff" }}
            />
            <span className="text-slate-400">{entry.name}</span>
            <span className="ml-auto pl-4 font-mono font-semibold text-slate-100">
              {formatNumber(Number(entry.value) || 0, "en", false)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function TrafficChart({
  series,
  height = 300,
  showClones = true,
}: {
  series: DailyPoint[];
  height?: number;
  showClones?: boolean;
}) {
  const data = series.map((point) => ({
    date: point.date,
    views: point.views,
    uniqueViews: point.uniqueViews,
    clones: point.clones,
  }));

  return (
    <div className="w-full">
      <div className="mb-3 flex items-center gap-4 text-[11px] text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-[#6ea8ff]" /> Views
        </span>
        {showClones && (
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-[#b18cff]" /> Clones
          </span>
        )}
        <span className="ml-auto hidden text-slate-500 sm:inline">
          Hover for exact daily counts
        </span>
      </div>
      <div style={{ width: "100%", height }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 6, right: 8, left: -10, bottom: 0 }}>
            <defs>
              <linearGradient id="rpViewsGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#6ea8ff" stopOpacity={0.32} />
                <stop offset="100%" stopColor="#6ea8ff" stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id="rpClonesGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#b18cff" stopOpacity={0.22} />
                <stop offset="100%" stopColor="#b18cff" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 6" stroke="rgba(148,163,184,0.12)" vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={(value: string) => formatShortDate(value, "en")}
              tick={{ fill: "#7f8ea6", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              minTickGap={32}
              dy={6}
            />
            <YAxis
              tickFormatter={(value: number) => compactNumber(Number(value))}
              tick={{ fill: "#7f8ea6", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              width={52}
              allowDecimals={false}
            />
            <Tooltip
              content={(props) => (
                <ChartTooltip
                  active={props.active as boolean | undefined}
                  payload={props.payload as unknown as TooltipEntry[] | undefined}
                  label={props.label as string | number | undefined}
                />
              )}
              cursor={{ stroke: "rgba(148,163,184,0.28)", strokeWidth: 1 }}
            />
            <Area
              type="monotone"
              dataKey="views"
              name="Views"
              stroke="#6ea8ff"
              strokeWidth={2.2}
              fill="url(#rpViewsGradient)"
              activeDot={{ r: 4, strokeWidth: 0 }}
            />
            {showClones && (
              <Area
                type="monotone"
                dataKey="clones"
                name="Clones"
                stroke="#b18cff"
                strokeWidth={1.8}
                fill="url(#rpClonesGradient)"
                activeDot={{ r: 3.5, strokeWidth: 0 }}
              />
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
