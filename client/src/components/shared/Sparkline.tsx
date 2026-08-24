import { Area, AreaChart, ResponsiveContainer, YAxis } from "recharts";
import type { TrendPoint } from "../../types";

interface SparklineProps {
  data: TrendPoint[];
  color?: string;
  height?: number;
  /** Unique id so multiple gradients on one page don't collide. */
  gradientId?: string;
}

/** Tiny inline area chart for the summary cards. No axes / tooltips. */
export function Sparkline({ data, color = "#3B82F6", height = 44, gradientId }: SparklineProps) {
  const id = gradientId ?? `spark-${color.replace("#", "")}`;
  if (!data || data.length === 0) {
    return <div style={{ height }} />;
  }
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.35} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <YAxis hide domain={["dataMin", "dataMax"]} />
        <Area
          type="monotone"
          dataKey="value"
          stroke={color}
          strokeWidth={2}
          fill={`url(#${id})`}
          isAnimationActive
          animationDuration={800}
          dot={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
