import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { dailyReadings } from "./usageData";

import {
  formatCompact,
  formatCount,
  formatDecimal,
  formatPercent,
} from "./displayFormat";

function formatTrafficTooltip(value, name, item) {
  const formatted =
    item.dataKey === "errorRate" ? formatPercent(value) : formatCount(value);
  return [formatted, name];
}

const axisProps = {
  dataKey: "date",
  tickFormatter: (value) => value.slice(5),
  interval: "preserveStartEnd",
  tickLine: false,
  axisLine: false,
  minTickGap: 24,
  padding: { left: 12, right: 12 },
};

export default function UsageCharts({ records }) {
  const daily = dailyReadings(records);
  if (!daily.length)
    return (
      <section className="panel">No chart data for this selection.</section>
    );
  return (
    <section className="charts">
      <article className="panel">
        <h2>Traffic and error rate</h2>
        <p className="caption">
          {daily[0].date} through {daily.at(-1).date}, inclusive
        </p>
        <div className="chart">
          <ResponsiveContainer>
            <AreaChart
              data={daily}
              margin={{ top: 10, right: 12, bottom: 8, left: 0 }}
            >
              <CartesianGrid vertical={false} stroke="#e8edf4" />
              <XAxis {...axisProps} />
              <YAxis yAxisId="traffic" tickFormatter={formatCompact} />
              <YAxis
                yAxisId="rate"
                orientation="right"
                tickFormatter={formatPercent}
                width={72}
              />
              <Tooltip formatter={formatTrafficTooltip} />
              <Legend />
              <Area
                yAxisId="traffic"
                name="Requests"
                dataKey="requests"
                stroke="#3478f6"
                fill="#dceaff"
              />
              <Area
                yAxisId="rate"
                name="Error rate"
                dataKey="errorRate"
                stroke="#c15c36"
                fill="transparent"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </article>
      <article className="panel">
        <h2>Latency trend</h2>
        <p className="caption">
          Mean of available service p95 readings; not an overall percentile.
        </p>
        <div className="chart">
          <ResponsiveContainer>
            <LineChart
              data={daily}
              margin={{ top: 10, right: 20, bottom: 8, left: 0 }}
            >
              <CartesianGrid vertical={false} stroke="#e8edf4" />
              <XAxis {...axisProps} />
              <YAxis unit=" ms" width={90} tickFormatter={formatDecimal} />
              <Tooltip formatter={(value) => `${formatDecimal(value)} ms`} />
              <Legend />
              <Line
                name="Mean service p95 (ms)"
                dataKey="p95"
                stroke="#c15c36"
                strokeWidth={2}
                dot={{ r: 2 }}
                connectNulls={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </article>
    </section>
  );
}
