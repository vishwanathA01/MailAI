import ChartFrame from "../charts/ChartFrame.jsx";
import GroupedBarChart from "../charts/GroupedBarChart.jsx";
import { shortDate, weekday } from "../charts/chartUtils.js";

const SERIES = [
  { key: "received", label: "Received", color: "var(--series-1)" },
  { key: "sent", label: "Sent", color: "var(--series-2)" },
];

export default function ActivityChart({ data }) {
  return (
    <ChartFrame
      title="Email activity"
      subtitle="Last 7 days"
      series={SERIES}
      rows={data}
      columns={[{ key: "date", label: "Date", format: shortDate }, { key: "received", label: "Received", numeric: true }, { key: "sent", label: "Sent", numeric: true }]}
    >
      <GroupedBarChart data={data} series={SERIES} labelFor={(d, _i, long) => (long ? shortDate(d.date) : weekday(d.date))} ariaLabel="Emails received and sent per day for the last 7 days" />
    </ChartFrame>
  );
}
