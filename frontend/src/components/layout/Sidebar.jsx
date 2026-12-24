import { NavLink } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { PenSquare, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { NAV_GROUPS } from "../../constants/navigation.js";
import { useWorkspaceStore } from "../../store/workspaceStore.js";
import { useEmailStore } from "../../store/emailStore.js";
import { useEmailCounts } from "../../hooks/useEmails.js";
import { notificationsApi } from "../../services/resourceService.js";
import { useAuthStore, hasRole } from "../../store/authStore.js";

export default function Sidebar() {
  const { sidebarCollapsed, toggleSidebar, mobileNavOpen, setMobileNav } = useWorkspaceStore();
  const openComposer = useEmailStore((s) => s.openComposer);
  const role = useAuthStore((s) => s.role);
  const { data: counts } = useEmailCounts();
  const { data: notif } = useQuery({ queryKey: ["notifications", "unread"], queryFn: notificationsApi.unreadCount, refetchInterval: 60000 });
  const countFor = (key) => (key === "notifications" ? notif?.count : counts?.[key]) || 0;

  return (
    <aside className={`sidebar ${sidebarCollapsed ? "collapsed" : ""} ${mobileNavOpen ? "mobile-open" : ""}`}>
      <div className="sidebar-brand">
        <img className="brand-wordmark" src="/mailai-mark.png" alt="" />
        <span className="brand-name">MailAI</span>
        <img className="brand-mark" src="/mailai-mark.png" alt="MailAI" />
      </div>
      {hasRole(role, "member") && (
        <div className="sidebar-compose">
          <button className="btn btn-primary btn-block" onClick={() => openComposer()} title="Compose">
            <PenSquare size={15} />
            {!sidebarCollapsed && "Compose"}
          </button>
        </div>
      )}
      <nav aria-label="Main">
        {NAV_GROUPS.map((group) => (
          <div className="nav-group" key={group.title}>
            <div className="nav-group-title">{group.title}</div>
            {group.items.map(({ to, label, icon: Icon, count }) => (
              <NavLink key={to} to={to} className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`} title={label} onClick={() => setMobileNav(false)}>
                <Icon size={17} />
                <span className="nav-label">{label}</span>
                {count && countFor(count) > 0 && <span className="nav-count">{countFor(count) > 99 ? "99+" : countFor(count)}</span>}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="sidebar-footer">
        <button className="btn btn-ghost btn-sm" onClick={toggleSidebar} aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}>
          {sidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          {!sidebarCollapsed && "Collapse"}
        </button>
      </div>
    </aside>
  );
}
