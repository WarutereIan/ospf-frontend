/**
 * Simple line or bar chart for the desk screens (officer, staff). The legend is
 * plain HTML text in the foreground colour (≥4.5:1) with a colour swatch, the
 * series colours are the dark status tokens, and every chart sits next to a
 * table with the same numbers, so the chart is a picture, never the only copy.
 * Load it with `LazyDeskChart` so recharts stays out of page chunks.
 */
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export const DESK_CHART_COLOURS = ["#A84300", "#1E40AF", "#166534", "#92400E", "#6B21A8"] as const;

export interface DeskSeries {
  key: string;
  label: string;
  /** Right-hand axis (e.g. money next to counts). */
  right?: boolean;
}

export interface DeskChartProps {
  kind?: "line" | "bar";
  data: Array<Record<string, string | number>>;
  /** Field holding the x-axis label (already formatted, e.g. "2 Dec"). */
  xKey: string;
  series: DeskSeries[];
  /** Short text description for screen readers ("Orders and value per day"). */
  label: string;
  format?: (value: number, key: string) => string;
  height?: number;
  /** false for a single series whose heading already names it (no legend box). */
  legend?: boolean;
}

export function DeskChart({ kind = "line", data, xKey, series, label, format, height = 260, legend = true }: DeskChartProps) {
  const fmt = (v: number, key: string) => (format ? format(v, key) : v.toLocaleString("en-GB"));
  const hasRight = series.some((s) => s.right);
  const axisTick = { fontSize: 14, fill: "#4B5563" };
  const common = (
    <>
      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
      <XAxis dataKey={xKey} tick={axisTick} stroke="#6B7280" />
      <YAxis yAxisId="left" tick={axisTick} stroke="#6B7280" allowDecimals={false} width={56} />
      {hasRight && <YAxis yAxisId="right" orientation="right" tick={axisTick} stroke="#6B7280" width={72} />}
      <Tooltip
        formatter={(value: number, _name: string, item: { dataKey?: unknown }) => fmt(Number(value), typeof item?.dataKey === "string" ? item.dataKey : "")}
        contentStyle={{ backgroundColor: "#fff", border: "1px solid #D1D5DB", borderRadius: 8, color: "#0F172A", fontSize: 14 }}
      />
    </>
  );
  return (
    <figure className="flex flex-col gap-3">
      <div role="img" aria-label={label} style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          {kind === "bar" ? (
            <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
              {common}
              {series.map((s, i) => (
                <Bar key={s.key} dataKey={s.key} name={s.label} yAxisId={s.right ? "right" : "left"} fill={DESK_CHART_COLOURS[i % DESK_CHART_COLOURS.length]} radius={[4, 4, 0, 0]} />
              ))}
            </BarChart>
          ) : (
            <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
              {common}
              {series.map((s, i) => (
                <Line
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  name={s.label}
                  yAxisId={s.right ? "right" : "left"}
                  stroke={DESK_CHART_COLOURS[i % DESK_CHART_COLOURS.length]}
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
              ))}
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
      {legend && <figcaption>
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-foreground">
          {series.map((s, i) => (
            <li key={s.key} className="flex items-center gap-2">
              <span aria-hidden="true" className="inline-block size-3 rounded-sm" style={{ backgroundColor: DESK_CHART_COLOURS[i % DESK_CHART_COLOURS.length] }} />
              {s.label}
            </li>
          ))}
        </ul>
      </figcaption>}
    </figure>
  );
}

export default DeskChart;
