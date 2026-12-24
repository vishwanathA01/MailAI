import { AlertTriangle, Inbox, ListChecks, Send, Target, Workflow } from "lucide-react";
import { Link } from "react-router-dom";
import { formatNumber } from "../../utils/format.js";

export default function DashboardStats({ stats }) {
  const tiles = [
    { label: "Unread", value: stats.unread, sub: `${stats.urgent} high priority`, icon: Inbox, to: "/inbox?unread=true" },
    { label: "Received (7d)", value: stats.receivedWeek, sub: `${stats.sentWeek} sent`, icon: Send, to: "/analytics" },
    { label: "Open leads", value: stats.openLeads, sub: "in pipeline", icon: Target, to: "/leads" },
    { label: "Follow-ups due", value: stats.followUpsDue, sub: stats.overdue ? `${stats.overdue} overdue` : "none overdue", icon: stats.overdue ? AlertTriangle : ListChecks, to: "/followups" },
    { label: "Automations", value: stats.activeWorkflows, sub: `${stats.workflowRuns} runs this week`, icon: Workflow, to: "/workflows" },
  ];
  return (
    <div className="grid-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
      {tiles.map(({ label, value, sub, icon: Icon, to }, index) => (
        <Link key={label} to={to} className={`card stat-tile stat-tile-${index + 1}`}>
          <span className="stat-tile-top">
            <span className="stat-label">{label}</span>
            <span className="stat-icon"><Icon size={17} /></span>
          </span>
          <span className="stat-value">{formatNumber(value)}</span>
          <span className="stat-sub">{sub}</span>
        </Link>
      ))}
    </div>
  );
}
