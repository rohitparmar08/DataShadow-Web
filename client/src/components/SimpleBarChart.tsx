import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface BarDatum {
  label: string;
  value: number;
}

// one series, so one colour and no legend; the card title names what is measured
export function SimpleBarChart({
  data,
  format = (n) => n.toLocaleString('en-IN'),
  height = 200,
  ariaLabel,
}: {
  data: BarDatum[];
  format?: (n: number) => string;
  height?: number;
  ariaLabel: string;
}) {
  return (
    <div role="img" aria-label={ariaLabel} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 20, right: 8, bottom: 0, left: 0 }}
          barCategoryGap="30%"
        >
          <CartesianGrid vertical={false} stroke="#E2E8F0" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={{ stroke: '#CBD5E1' }}
            tick={{ fill: '#475569', fontSize: 12 }}
            interval={0}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fill: '#64748B', fontSize: 12 }}
            tickFormatter={format}
            width={56}
            allowDecimals={false}
          />
          <Tooltip
            cursor={{ fill: 'rgb(15 42 74 / 0.05)' }}
            formatter={(v) => [format(Number(v)), '']}
            separator=""
            contentStyle={{ borderRadius: 8, borderColor: '#E2E8F0', fontSize: 12 }}
          />
          <Bar dataKey="value" fill="#0E9F9A" radius={[4, 4, 0, 0]} maxBarSize={48}>
            <LabelList
              dataKey="value"
              position="top"
              formatter={(v) => format(Number(v))}
              style={{ fill: '#334155', fontSize: 12 }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
