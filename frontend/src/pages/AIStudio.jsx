import { Fragment, useState } from "react";
import { Copy, PenLine, ScanSearch, Shield, SpellCheck, Wand2 } from "lucide-react";
import Button from "../components/common/Button.jsx";
import Input, { Select, Textarea } from "../components/common/Input.jsx";
import AgentStatus from "../components/ai/AgentStatus.jsx";
import PriorityBadge from "../components/ai/PriorityBadge.jsx";
import SentimentIndicator from "../components/ai/SentimentIndicator.jsx";
import { aiService, TONES } from "../services/aiService.js";
import { useAIMutation } from "../hooks/useAI.js";
import { useEmailStore } from "../store/emailStore.js";
import { toast } from "../store/notificationStore.js";
import { titleCase } from "../utils/format.js";

const TABS = [
  { key: "compose", label: "Compose", icon: PenLine },
  { key: "tone", label: "Rewrite tone", icon: Wand2 },
  { key: "grammar", label: "Grammar", icon: SpellCheck },
  { key: "analyze", label: "Analyze email", icon: ScanSearch },
  { key: "security", label: "Security scan", icon: Shield },
];

function Output({ text, onUse }) {
  if (!text) return null;
  return (
    <div className="stack-sm">
      <div className="mail-message" style={{ padding: 14, whiteSpace: "pre-wrap" }}>{text}</div>
      <div className="row">
        <Button size="sm" icon={Copy} onClick={() => navigator.clipboard.writeText(text).then(() => toast.success("Copied"))}>Copy</Button>
        {onUse && <Button size="sm" variant="primary" onClick={onUse}>Open in composer</Button>}
      </div>
    </div>
  );
}

function ComposeTool() {
  const [form, setForm] = useState({ prompt: "", tone: "professional", recipientName: "" });
  const openComposer = useEmailStore((s) => s.openComposer);
  const run = useAIMutation(() => aiService.compose({ ...form, recipientName: form.recipientName || undefined }));
  return (
    <div className="stack">
      <Textarea label="What should the email say?" rows={4} value={form.prompt} onChange={(e) => setForm({ ...form, prompt: e.target.value })} placeholder="Thank Maria for her patience, confirm the duplicate charge was refunded and offer a 10% discount next month" />
      <div className="grid-2">
        <Select label="Tone" value={form.tone} onChange={(e) => setForm({ ...form, tone: e.target.value })} options={TONES} />
        <Input label="Recipient name" value={form.recipientName} onChange={(e) => setForm({ ...form, recipientName: e.target.value })} />
      </div>
      <div><Button variant="primary" icon={Wand2} loading={run.isPending} disabled={form.prompt.trim().length < 3} onClick={() => run.mutate()}>Write email</Button></div>
      {run.data && (
        <>
          <div><strong>Subject:</strong> {run.data.subject}</div>
          <Output text={run.data.body} onUse={() => openComposer({ subject: run.data.subject, bodyText: run.data.body })} />
          <span className="muted small">Generated with {run.data.provider}</span>
        </>
      )}
    </div>
  );
}

function ToneTool() {
  const [text, setText] = useState("");
  const [tone, setTone] = useState("formal");
  const run = useAIMutation(() => aiService.tone(text, tone));
  return (
    <div className="stack">
      <Textarea label="Your text" rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder="hey, can't make it thursday, can we do next week? thanks" />
      <div className="row">
        <div style={{ width: 200 }}><Select value={tone} onChange={(e) => setTone(e.target.value)} options={TONES} aria-label="Tone" /></div>
        <Button variant="primary" loading={run.isPending} disabled={!text.trim()} onClick={() => run.mutate()}>Rewrite</Button>
      </div>
      <Output text={run.data?.text} />
    </div>
  );
}

function GrammarTool() {
  const [text, setText] = useState("");
  const run = useAIMutation(() => aiService.grammar(text));
  return (
    <div className="stack">
      <Textarea label="Text to correct" rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder="i recieve teh report untill friday , thier team will definately review it" />
      <div><Button variant="primary" icon={SpellCheck} loading={run.isPending} disabled={!text.trim()} onClick={() => run.mutate()}>Fix grammar</Button></div>
      {run.data && (
        <>
          <Output text={run.data.text} />
          {run.data.corrections?.length > 0 && (
            <div className="row-wrap">{run.data.corrections.map((c, i) => <span key={i} className="badge badge-outline">{c.original} → {c.corrected}</span>)}</div>
          )}
        </>
      )}
    </div>
  );
}

function AnalyzeTool() {
  const [form, setForm] = useState({ sender: "", subject: "", body: "" });
  const run = useAIMutation(() => aiService.analyze({ ...form, sender: form.sender || undefined }));
  const r = run.data;
  return (
    <div className="stack">
      <div className="grid-2">
        <Input label="Sender" value={form.sender} onChange={(e) => setForm({ ...form, sender: e.target.value })} placeholder="jane@acme.com" />
        <Input label="Subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
      </div>
      <Textarea label="Email body" rows={6} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
      <div><Button variant="primary" icon={ScanSearch} loading={run.isPending} disabled={!form.body.trim()} onClick={() => run.mutate()}>Analyze</Button></div>
      {r && (
        <div className="grid-2">
          <div className="card card-body stack-sm">
            <strong>Classification</strong>
            <div className="row-wrap">
              <PriorityBadge priority={r.classification.priority} />
              <SentimentIndicator sentiment={r.classification.sentiment} />
              <span className="badge badge-outline">{titleCase(r.classification.category)}</span>
              {r.classification.is_spam && <span className="badge badge-red">Spam ({r.classification.spam_score})</span>}
            </div>
            <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{r.classification.reasons?.map((x) => <li key={x}>{x}</li>)}</ul>
            <strong style={{ marginTop: 8 }}>Summary</strong>
            <p>{r.summary.summary}</p>
            {r.summary.action_items?.length > 0 && <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{r.summary.action_items.map((x) => <li key={x}>{x}</li>)}</ul>}
          </div>
          <div className="card card-body stack-sm">
            <strong>Lead intelligence</strong>
            <div className="row"><span className={`badge ${r.lead.is_lead ? "badge-green" : ""}`}>{r.lead.is_lead ? "Sales lead" : "Not a lead"}</span><span className="score"><span className="score-bar"><span style={{ width: `${r.lead.score}%` }} /></span>{r.lead.score}</span></div>
            <dl className="kv">
              {Object.entries(r.lead.extracted || {}).filter(([k, v]) => v && k !== "business_domain").map(([k, v]) => (<Fragment key={k}><dt>{titleCase(k)}</dt><dd>{String(v)}</dd></Fragment>))}
            </dl>
            {r.lead.signals?.length > 0 && <div className="row-wrap">{r.lead.signals.map((s) => <span key={s} className="badge badge-outline">{s}</span>)}</div>}
            {r.followup?.needs_followup && <div className="alert alert-info">Suggested follow-up in {r.followup.days} day(s): {r.followup.suggested_title}</div>}
            {r.meeting?.is_meeting_request && <div className="alert alert-info">Meeting request detected{r.meeting.proposed_times?.length ? `: ${r.meeting.proposed_times.join(", ")}` : ""}</div>}
          </div>
        </div>
      )}
    </div>
  );
}

function SecurityTool() {
  const [text, setText] = useState("");
  const run = useAIMutation(() => aiService.securityScan(text));
  const r = run.data;
  const riskClass = { none: "badge-green", low: "badge-blue", medium: "badge-amber", high: "badge-red" };
  return (
    <div className="stack">
      <Textarea label="Text to scan" rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste an email to check for prompt injection, PII and abusive content" />
      <div><Button variant="primary" icon={Shield} loading={run.isPending} disabled={!text.trim()} onClick={() => run.mutate()}>Scan</Button></div>
      {r && (
        <div className="card card-body stack-sm">
          <div className="row"><strong>Prompt injection risk</strong><span className={`badge ${riskClass[r.injection_risk]}`}>{r.injection_risk}</span>{r.safe ? <span className="badge badge-green">Safe for automation</span> : <span className="badge badge-red">Hold for review</span>}</div>
          {r.matches?.length > 0 && <div className="row-wrap">{r.matches.map((m) => <span key={m} className="badge badge-outline">{m}</span>)}</div>}
          <strong>PII found</strong>
          {r.pii?.length ? <div className="row-wrap">{r.pii.map((p, i) => <span key={i} className="badge">{p.type}: {p.masked}</span>)}</div> : <span className="muted small">None</span>}
          {r.moderation?.flagged && <div className="alert alert-warning">Abusive language detected: {r.moderation.matches.join(", ")}</div>}
        </div>
      )}
    </div>
  );
}

const TOOLS = { compose: ComposeTool, tone: ToneTool, grammar: GrammarTool, analyze: AnalyzeTool, security: SecurityTool };

export default function AIStudio() {
  const [tab, setTab] = useState("compose");
  const Tool = TOOLS[tab];
  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>AI Studio</h1>
          <p>Writing, analysis and security tools powered by MailPilot's AI agents.</p>
        </div>
      </div>
      <div className="grid-dash">
        <div className="card">
          <div className="card-body">
            <div className="tabs">
              {TABS.map(({ key, label, icon: Icon }) => (
                <button key={key} className={`tab ${tab === key ? "active" : ""}`} onClick={() => setTab(key)}><Icon size={14} /> {label}</button>
              ))}
            </div>
            <Tool />
          </div>
        </div>
        <AgentStatus />
      </div>
    </div>
  );
}
