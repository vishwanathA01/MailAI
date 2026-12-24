import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Inbox, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { analyticsApi } from "../services/resourceService.js";
import { useAuthStore } from "../store/authStore.js";
import { useAIStatus } from "../hooks/useAI.js";
import Loader, { ErrorState } from "../components/common/Loader.jsx";
import DashboardStats from "../components/dashboard/DashboardStats.jsx";
import ActivityChart from "../components/dashboard/ActivityChart.jsx";
import RecentEmails from "../components/dashboard/RecentEmails.jsx";
import AutomationOverview from "../components/dashboard/AutomationOverview.jsx";
import ProductivityWidget from "../components/dashboard/ProductivityWidget.jsx";

export default function Dashboard() {
  const user = useAuthStore((s) => s.user);
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["analytics", "dashboard"], queryFn: analyticsApi.dashboard, refetchInterval: 60000 });
  const { data: ai } = useAIStatus();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const today = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(new Date());

  return (
    <div className="page page-dashboard">
      <div className="dashboard-hero">
        <div className="dashboard-hero-copy">
          <div className="dashboard-eyebrow"><span className="dashboard-live-dot" /> WORKSPACE OVERVIEW</div>
          <h1>{greeting}, {user?.name?.split(" ")[0]}</h1>
          <p>Your team’s email activity and priorities, all in one place.</p>
          <div className="dashboard-actions">
            <Link to="/inbox" className="btn btn-primary"><Inbox size={15} /> Open inbox <ArrowUpRight size={14} /></Link>
            <Link to="/ai-studio" className="btn dashboard-ai-button"><Sparkles size={15} /> Explore AI Studio</Link>
          </div>
        </div>
        <div className="dashboard-hero-meta">
          <span className="dashboard-date">{today}</span>
          {ai && (
            <Link to="/ai-studio" className={`badge ${ai.online ? "badge-green" : "badge-red"}`}>
              <Sparkles size={12} /> AI {ai.online ? `online · ${ai.provider}` : "offline"}
            </Link>
          )}
        </div>
      </div>
      {isLoading ? (
        <Loader />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : (
        <div className="stack" style={{ gap: 16 }}>
          <DashboardStats stats={data.stats} />
          <div className="grid-dash">
            <ActivityChart data={data.activity} />
            <RecentEmails emails={data.recentEmails} />
          </div>
          <div className="grid-2">
            <AutomationOverview workflows={data.workflows} />
            <ProductivityWidget />
          </div>
        </div>
      )}
    </div>
  );
}
