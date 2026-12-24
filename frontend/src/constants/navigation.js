import {
  LayoutDashboard, Inbox, Star, Send, FileText, CalendarClock, Target, Users, Megaphone, ListChecks,
  Workflow, Sparkles, MessageSquare, ChartColumn, Bell, Plug, Settings, UserPlus,
} from "lucide-react";

export const NAV_GROUPS = [
  {
    title: "Mail",
    items: [
      { to: "/inbox", label: "Inbox", icon: Inbox, count: "unread" },
      { to: "/starred", label: "Starred", icon: Star },
      { to: "/sent", label: "Sent", icon: Send },
      { to: "/drafts", label: "Drafts", icon: FileText, count: "pendingApproval" },
      { to: "/scheduled", label: "Scheduled", icon: CalendarClock },
    ],
  },
  {
    title: "Growth",
    items: [
      { to: "/leads", label: "Leads", icon: Target },
      { to: "/contacts", label: "Contacts", icon: Users },
      { to: "/followups", label: "Follow-ups", icon: ListChecks },
      { to: "/campaigns", label: "Campaigns", icon: Megaphone },
    ],
  },
  {
    title: "Automation",
    items: [
      { to: "/workflows", label: "Workflows", icon: Workflow },
      { to: "/ai-studio", label: "AI Studio", icon: Sparkles },
      { to: "/assistant", label: "AI Assistant", icon: MessageSquare },
    ],
  },
  {
    title: "Insights",
    items: [
      { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { to: "/analytics", label: "Analytics", icon: ChartColumn },
    ],
  },
  {
    title: "Workspace",
    items: [
      { to: "/notifications", label: "Notifications", icon: Bell, count: "notifications" },
      { to: "/team", label: "Team", icon: UserPlus },
      { to: "/integrations", label: "Integrations", icon: Plug },
      { to: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

export const CATEGORIES = ["sales", "support", "billing", "meeting", "recruiting", "newsletter", "notification", "personal", "other"];
export const PRIORITIES = ["urgent", "high", "medium", "low"];
export const LEAD_STAGES = ["new", "contacted", "qualified", "proposal", "won", "lost"];
