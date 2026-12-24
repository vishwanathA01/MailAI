import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, ChevronDown, Maximize2, Minimize2, Paperclip, Save, Send, SpellCheck, Sparkles, Wand2, X } from "lucide-react";
import Button from "../common/Button.jsx";
import { Select } from "../common/Input.jsx";
import { useEmailStore } from "../../store/emailStore.js";
import { emailService } from "../../services/emailService.js";
import { aiService, TONES } from "../../services/aiService.js";
import { integrationService } from "../../services/integrationService.js";
import { getErrorMessage } from "../../services/api.js";
import { toast } from "../../store/notificationStore.js";
import { parseRecipients, toLocalInput } from "../../utils/format.js";

const MAX_BYTES = 10 * 1024 * 1024;
const readBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

export default function EmailComposer() {
  const { composer, closeComposer } = useEmailStore();
  const qc = useQueryClient();
  const [draft, setDraft] = useState(composer.draft);
  const [showCc, setShowCc] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [tone, setTone] = useState("professional");
  const [scheduleAt, setScheduleAt] = useState("");
  const [busy, setBusy] = useState(null);
  const fileRef = useRef(null);
  const { data: mailboxes = [] } = useQuery({ queryKey: ["mailboxes"], queryFn: integrationService.mailboxes, enabled: composer.open });
  const [mailboxId, setMailboxId] = useState("");

  useEffect(() => {
    setDraft(composer.draft);
    setShowCc(Boolean(composer.draft.cc || composer.draft.bcc));
    setScheduleAt(composer.draft.scheduledAt ? toLocalInput(composer.draft.scheduledAt) : "");
    setAiOpen(false);
  }, [composer.draft]);

  if (!composer.open) return null;
  const set = (key) => (e) => setDraft({ ...draft, [key]: e.target.value });

  const payload = () => ({
    to: parseRecipients(draft.to),
    cc: parseRecipients(draft.cc),
    bcc: parseRecipients(draft.bcc),
    subject: draft.subject,
    bodyText: draft.bodyText,
  });

  const run = async (label, fn) => {
    setBusy(label);
    try {
      await fn();
    } catch (err) {
      toast.error(`${label} failed`, getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const finish = (message) => {
    qc.invalidateQueries({ queryKey: ["emails"] });
    toast.success(message);
    closeComposer();
  };

  const submit = (action) =>
    run(action === "draft" ? "Save" : action === "schedule" ? "Schedule" : "Send", async () => {
      const scheduledAt = action === "schedule" ? new Date(scheduleAt).toISOString() : undefined;
      if (action === "schedule" && !scheduleAt) throw new Error("Pick a date and time first");
      if (draft.id) {
        // Sending now clears any earlier schedule; saving a draft leaves it untouched.
        const schedulePatch = action === "schedule" ? { scheduledAt } : action === "send" ? { scheduledAt: null } : {};
        await emailService.update(draft.id, { ...payload(), ...schedulePatch });
        if (action === "draft") return finish("Draft saved");
        await emailService.send(draft.id);
        return finish(action === "schedule" ? "Email scheduled" : "Email queued for delivery");
      }
      const files = await Promise.all((draft.attachments || []).map(async (f) => ({ filename: f.name, mimeType: f.type, contentBase64: await readBase64(f) })));
      await emailService.compose({ ...payload(), inReplyToEmailId: draft.inReplyToEmailId || undefined, mailboxId: mailboxId || undefined, attachments: files, action, scheduledAt });
      finish({ draft: "Draft saved", schedule: "Email scheduled", send: "Email queued for delivery" }[action]);
    });

  const aiWrite = () =>
    run("AI compose", async () => {
      const res = await aiService.compose({ prompt: aiPrompt, tone, recipientName: parseRecipients(draft.to)[0]?.name || undefined });
      setDraft({ ...draft, subject: draft.subject || res.subject, bodyText: res.body });
      toast.info("Draft written by AI", "Review and edit before sending.");
    });
  const aiTone = () => run("Rewrite", async () => setDraft({ ...draft, bodyText: (await aiService.tone(draft.bodyText, tone)).text }));
  const aiGrammar = () =>
    run("Grammar check", async () => {
      const res = await aiService.grammar(draft.bodyText);
      setDraft({ ...draft, bodyText: res.text });
      toast.success(res.corrections?.length ? `${res.corrections.length} correction(s) applied` : "No issues found");
    });

  const addFiles = (e) => {
    const files = [...e.target.files];
    const tooBig = files.find((f) => f.size > MAX_BYTES);
    if (tooBig) toast.error("Attachment too large", `${tooBig.name} exceeds 10 MB`);
    setDraft({ ...draft, attachments: [...(draft.attachments || []), ...files.filter((f) => f.size <= MAX_BYTES)] });
    e.target.value = "";
  };

  return (
    <div className={`composer ${expanded ? "expanded" : ""}`} role="dialog" aria-label="Compose email">
      <div className="composer-head">
        <span style={{ flex: 1 }}>{draft.id ? "Edit draft" : draft.inReplyToEmailId ? "Reply" : "New message"}</span>
        <button className="btn btn-ghost btn-sm btn-icon" onClick={() => setExpanded((x) => !x)} aria-label={expanded ? "Shrink" : "Expand"}>
          {expanded ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
        </button>
        <button className="btn btn-ghost btn-sm btn-icon" onClick={closeComposer} aria-label="Close composer"><X size={16} /></button>
      </div>
      <div className="composer-fields">
        {mailboxes.length > 1 && !draft.id && (
          <div className="composer-line">
            <label htmlFor="c-from">From</label>
            <select id="c-from" className="select" style={{ border: "none", height: 36 }} value={mailboxId} onChange={(e) => setMailboxId(e.target.value)}>
              <option value="">Default mailbox</option>
              {mailboxes.map((m) => <option key={m._id} value={m._id}>{m.emailAddress} ({m.provider})</option>)}
            </select>
          </div>
        )}
        <div className="composer-line">
          <label htmlFor="c-to">To</label>
          <input id="c-to" value={draft.to} onChange={set("to")} placeholder="name@example.com, Jane <jane@acme.com>" autoFocus />
          {!showCc && <button className="btn btn-ghost btn-sm" onClick={() => setShowCc(true)}>Cc/Bcc</button>}
        </div>
        {showCc && (
          <>
            <div className="composer-line"><label htmlFor="c-cc">Cc</label><input id="c-cc" value={draft.cc} onChange={set("cc")} /></div>
            <div className="composer-line"><label htmlFor="c-bcc">Bcc</label><input id="c-bcc" value={draft.bcc} onChange={set("bcc")} /></div>
          </>
        )}
        <div className="composer-line"><label htmlFor="c-subject">Subject</label><input id="c-subject" value={draft.subject} onChange={set("subject")} /></div>
      </div>
      {aiOpen && (
        <div className="composer-ai stack-sm">
          <div className="row">
            <Sparkles size={15} color="var(--accent-text)" />
            <strong className="small">Write with AI</strong>
            <span className="spacer" />
            <div style={{ width: 150 }}><Select value={tone} onChange={(e) => setTone(e.target.value)} options={TONES} aria-label="Tone" /></div>
          </div>
          <div className="row">
            <input className="input" placeholder="Describe the email, e.g. ask Jane for a call next week about the 50-seat quote" value={aiPrompt} onChange={(e) => setAiPrompt(e.target.value)} onKeyDown={(e) => e.key === "Enter" && aiPrompt.length > 2 && aiWrite()} />
            <Button variant="primary" icon={Wand2} loading={busy === "AI compose"} disabled={aiPrompt.trim().length < 3} onClick={aiWrite}>Write</Button>
          </div>
          <div className="row">
            <Button size="sm" loading={busy === "Rewrite"} disabled={!draft.bodyText.trim()} onClick={aiTone}>Rewrite in {tone} tone</Button>
            <Button size="sm" icon={SpellCheck} loading={busy === "Grammar check"} disabled={!draft.bodyText.trim()} onClick={aiGrammar}>Fix grammar</Button>
          </div>
        </div>
      )}
      <div className="composer-body">
        <textarea value={draft.bodyText} onChange={set("bodyText")} placeholder="Write your message…" aria-label="Message body" />
      </div>
      {draft.attachments?.length > 0 && (
        <div className="row-wrap" style={{ padding: "0 14px 8px" }}>
          {draft.attachments.map((f, i) => (
            <span key={`${f.name}-${i}`} className="attachment">
              <Paperclip size={13} /> {f.name}
              <button className="btn btn-ghost btn-sm btn-icon" onClick={() => setDraft({ ...draft, attachments: draft.attachments.filter((_, j) => j !== i) })} aria-label={`Remove ${f.name}`}><X size={12} /></button>
            </span>
          ))}
        </div>
      )}
      <div className="composer-foot">
        <Button variant="primary" icon={Send} loading={busy === "Send"} onClick={() => submit("send")}>Send</Button>
        <input type="datetime-local" className="input" style={{ width: 200 }} value={scheduleAt} min={toLocalInput(new Date())} onChange={(e) => setScheduleAt(e.target.value)} aria-label="Schedule send time" />
        <Button icon={CalendarClock} loading={busy === "Schedule"} disabled={!scheduleAt} onClick={() => submit("schedule")}>Schedule</Button>
        <span className="spacer" />
        <Button variant="ghost" icon={Sparkles} onClick={() => setAiOpen((x) => !x)} aria-pressed={aiOpen}>AI <ChevronDown size={13} /></Button>
        {!draft.id && (
          <>
            <input ref={fileRef} type="file" multiple hidden onChange={addFiles} />
            <Button variant="ghost" icon={Paperclip} onClick={() => fileRef.current?.click()} aria-label="Attach files" />
          </>
        )}
        <Button variant="ghost" icon={Save} loading={busy === "Save"} onClick={() => submit("draft")} aria-label="Save draft" title="Save draft" />
      </div>
    </div>
  );
}
