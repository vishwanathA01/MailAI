import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, Building2, Check, LogOut, Menu, Moon, Monitor, Plus, Search, Settings, Sun } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import Dropdown from "../common/Dropdown.jsx";
import { useAuth } from "../../hooks/useAuth.js";
import { useWorkspaceStore } from "../../store/workspaceStore.js";
import { notificationsApi, orgApi } from "../../services/resourceService.js";
import { initials } from "../../utils/format.js";
import { toast } from "../../store/notificationStore.js";
import { getErrorMessage } from "../../services/api.js";

export default function Header() {
  const { user, organization, organizations, role, logout, switchOrganization } = useAuth();
  const { theme, setTheme, setMobileNav } = useWorkspaceStore();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const { data: notif } = useQuery({ queryKey: ["notifications", "unread"], queryFn: notificationsApi.unreadCount, refetchInterval: 60000 });

  const search = (e) => {
    e.preventDefault();
    navigate(`/inbox?q=${encodeURIComponent(q.trim())}`);
  };

  const createWorkspace = async () => {
    const name = window.prompt("Name of the new workspace");
    if (!name?.trim()) return;
    try {
      const org = await orgApi.create(name.trim());
      await switchOrganization(org._id);
      toast.success("Workspace created", org.name);
    } catch (err) {
      toast.error("Could not create workspace", getErrorMessage(err));
    }
  };

  const themeIcon = { light: Sun, dark: Moon, system: Monitor }[theme];

  return (
    <header className="topbar">
      <button className="btn btn-ghost btn-icon mobile-only" onClick={() => setMobileNav(true)} aria-label="Open navigation">
        <Menu size={18} />
      </button>
      <form className="topbar-search" onSubmit={search} role="search">
        <Search size={15} />
        <input className="input" placeholder="Search mail by sender, subject or content…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search mail" />
      </form>
      <div className="spacer" />
      <Dropdown
        trigger={<button className="btn btn-ghost btn-icon" aria-label="Theme">{(() => { const I = themeIcon; return <I size={17} />; })()}</button>}
        items={[
          { heading: "Theme" },
          { label: "Light", icon: Sun, onClick: () => setTheme("light") },
          { label: "Dark", icon: Moon, onClick: () => setTheme("dark") },
          { label: "System", icon: Monitor, onClick: () => setTheme("system") },
        ]}
      />
      <button className="btn btn-ghost btn-icon" style={{ position: "relative" }} onClick={() => navigate("/notifications")} aria-label="Notifications">
        <Bell size={17} />
        {notif?.count > 0 && <span className="notif-dot">{notif.count > 9 ? "9+" : notif.count}</span>}
      </button>
      <Dropdown
        trigger={
          <button className="btn btn-ghost" style={{ height: 40, paddingLeft: 6 }} aria-label="Account menu">
            <span className="avatar">{initials(user?.name, user?.email)}</span>
            <span style={{ textAlign: "left", lineHeight: 1.2 }} className="truncate">
              <div style={{ fontSize: 13 }}>{user?.name}</div>
              <div className="muted" style={{ fontSize: 11 }}>{organization?.name} · {role}</div>
            </span>
          </button>
        }
        items={[
          { heading: "Workspaces" },
          ...organizations.map((o) => ({
            label: o.name,
            icon: o.id === organization?._id ? Check : Building2,
            onClick: () => o.id !== organization?._id && switchOrganization(o.id),
          })),
          { label: "New workspace", icon: Plus, onClick: createWorkspace },
          { divider: true },
          { label: "Settings", icon: Settings, onClick: () => navigate("/settings") },
          { label: "Sign out", icon: LogOut, danger: true, onClick: logout },
        ]}
      />
    </header>
  );
}
