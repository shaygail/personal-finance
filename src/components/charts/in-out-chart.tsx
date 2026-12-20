"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatCurrency } from "@/lib/utils";

type Point = { label: string; moneyIn: number; moneyOut: number };

const IN = "#257de0";
const OUT = "#f47230";

function TooltipBody({ active, payload, label }: { active?: boolean; payload?: { payload: Point }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm">
      <p className="mb-1 font-medium text-slate-900">{label}</p>
      <p className="flex items-center gap-2 text-slate-700">
        <span className="h-2 w-2 rounded-full" style={{ background: IN }} /> In {formatCurrency(p.moneyIn)}
      </p>
      <p className="flex items-center gap-2 text-slate-700">
        <span className="h-2 w-2 rounded-full" style={{ background: OUT }} /> Out {formatCurrency(p.moneyOut)}
      </p>
      <p className="mt-1 border-t border-slate-100 pt-1 text-slate-500">
        Left over {formatCurrency(p.moneyIn - p.moneyOut)}
      </p>
    </div>
  );
}

export function InOutChart({ data }: { data: Point[] }) {
  return (
    <div>
      <div className="mb-3 flex gap-4 text-xs text-slate-600">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: IN }} /> Money in
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: OUT }} /> Money out
        </span>
      </div>
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} barGap={2} barCategoryGap="28%" margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="#f1f5f9" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "#64748b" }} />
            <YAxis
              width={52}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 12, fill: "#64748b" }}
              tickFormatter={(v: number) => (v >= 1000 ? `$${Math.round(v / 1000)}k` : `$${v}`)}
            />
            <Tooltip content={<TooltipBody />} cursor={{ fill: "#f8fafc" }} />
            <Bar dataKey="moneyIn" name="Money in" fill={IN} radius={[4, 4, 0, 0]} maxBarSize={28} />
            <Bar dataKey="moneyOut" name="Money out" fill={OUT} radius={[4, 4, 0, 0]} maxBarSize={28} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
