import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CircleCheck, Mail, RefreshCw, Star, Unplug } from "lucide-react";
import Button from "../components/common/Button.jsx";
import Loader from "../components/common/Loader.jsx";
import { integrationService } from "../services/integrationService.js";
import { useResourceMutation } from "../hooks/useResource.js";
import { useAuthStore, hasRole } from "../store/authStore.js";
import { toast } from "../store/notificationStore.js";
import { getErrorMessage } from "../services/api.js";
import { timeAgo } from "../utils/format.js";

const PROVIDERS = [
  { key: "gmail", name: "Gmail", color: "#ea4335", letter: "G", env: "GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI", doc: "docs/GMAIL_INTEGRATION.md" },
  { key: "outlook", name: "Microsoft Outlook", color: "#0a64d6", letter: "O", env: "MICROSOFT_CLIENT_ID, MICROSOFT_CLIENT_SECRET, MICROSOFT_REDIRECT_URI", doc: "docs/OUTLOOK_INTEGRATION.md" },
];

export default function Integrations() {
  const [params, setParams] = useSearchParams();
  const isAdmin = hasRole(useAuthStore((s) => s.role), "admin");
  const { data, isLoading } = useQuery({ queryKey: ["integrations"], queryFn: integrationService.status, refetchInterval: 15000 });
  const sync = useResourceMutation(["integrations"], (id) => integrationService.sync(id), { success: "Sync started" });
  const setDefault = useResourceMutation(["integrations", "mailboxes"], (id) => integrationService.setDefault(id), { success: "Default sending mailbox updated" });
  const disconnect = useResourceMutation(["integrations", "mailboxes"], (id) => integrationService.disconnect(id), { success: "Mailbox disconnected" });

  useEffect(() => {
    if (params.get("connected")) toast.success(`${params.get("connected") === "gmail" ? "Gmail" : "Outlook"} connected`, "Your mailbox is syncing.");
    if (params.get("error")) toast.error("Connection failed", params.get("error"));
    if (params.get("connected") || params.get("error")) setParams({}, { replace: true });
  }, [params, setParams]);

  const connect = async (provider) => {
    try {
      const { url } = await integrationService.connect(provider);
      window.location.href = url;
    } catch (err) {
      toast.error("Cannot connect", getErrorMessage(err));
    }
  };

  if (isLoading) return <div className="page"><Loader /></div>;
  const mailboxes = data?.mailboxes || [];

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Integrations</h1>
          <p>Connect mailboxes so MailPilot can sync, triage and send email on your behalf.</p>
        </div>
      </div>
      <div className="grid-2">
        {PROVIDERS.map((p) => {
          const configured = data?.[p.key]?.configured;
          return (
            <div key={p.key} className="card card-body provider-card">
              <span className="provider-logo" style={{ background: p.color }}>{p.letter}</span>
              <div style={{ flex: 1 }} className="stack-sm">
                <div className="row"><h3>{p.name}</h3>{configured ? <span className="badge badge-green">Available</span> : <span className="badge badge-amber">Not configured</span>}</div>
                <p className="muted small">OAuth 2.0 with encrypted tokens. New mail syncs via {p.key === "gmail" ? (data?.gmail?.pushEnabled ? "Pub/Sub push" : "polling every few minutes") : "Graph change notifications or polling"}.</p>
                {!configured && <p className="small">Set <span className="mono">{p.env}</span> in <span className="mono">backend/.env</span>. See <span className="mono">{p.doc}</span>.</p>}
                {isAdmin && <div><Button variant="primary" disabled={!configured} onClick={() => connect(p.key)}>Connect {p.name}</Button></div>}
              </div>
            </div>
          );
        })}
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-header"><Mail size={16} /><h3>Connected mailboxes</h3></div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Mailbox</th><th>Provider</th><th>Status</th><th>Last sync</th><th className="num">Synced</th><th /></tr></thead>
            <tbody>
              {mailboxes.map((m) => (
                <tr key={m._id}>
                  <td><div className="row" style={{ gap: 6 }}><strong>{m.emailAddress}</strong>{m.isDefault && <span className="badge badge-blue">Default sender</span>}</div>{m.sync?.lastError && <div className="small" style={{ color: "var(--danger)" }}>{m.sync.lastError}</div>}</td>
                  <td>{m.provider === "local" ? "Workspace mailbox" : m.provider}</td>
                  <td><span className={`badge ${m.status === "active" ? "badge-green" : m.status === "syncing" ? "badge-blue" : "badge-red"}`}>{m.status === "active" ? <><CircleCheck size={11} /> active</> : m.status}</span></td>
                  <td className="small muted">{m.provider === "local" ? "—" : m.sync?.lastSyncedAt ? timeAgo(m.sync.lastSyncedAt) : "pending"}</td>
                  <td className="num">{m.provider === "local" ? "—" : m.sync?.messagesSynced || 0}</td>
                  <td>
                    <div className="row" style={{ gap: 4, justifyContent: "flex-end" }}>
                      {m.provider !== "local" && <Button size="sm" icon={RefreshCw} loading={sync.isPending && sync.variables === m._id} onClick={() => sync.mutate(m._id)}>Sync</Button>}
                      {isAdmin && !m.isDefault && <Button size="sm" icon={Star} onClick={() => setDefault.mutate(m._id)}>Make default</Button>}
                      {isAdmin && m.provider !== "local" && <Button size="sm" variant="danger" icon={Unplug} onClick={() => window.confirm(`Disconnect ${m.emailAddress}?`) && disconnect.mutate(m._id)}>Disconnect</Button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card-footer" style={{ justifyContent: "flex-start" }}>
          <span className="muted small">
            {data?.smtp?.configured
              ? "Outgoing mail from the workspace mailbox is delivered via your SMTP server."
              : "The workspace mailbox cannot deliver outgoing email. Select a connected Gmail or Outlook mailbox, or configure SMTP_HOST in backend/.env for real delivery."}
          </span>
        </div>
      </div>
    </div>
  );
}
