import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Bot, Send, Trash2 } from "lucide-react";
import Button from "../common/Button.jsx";
import { aiService } from "../../services/aiService.js";
import { useAIMutation } from "../../hooks/useAI.js";
import { useAuthStore } from "../../store/authStore.js";
import { initials } from "../../utils/format.js";

const SUGGESTIONS = ["What's urgent right now?", "Summarize my inbox", "Any emails from Jane?", "What follow-ups are pending?", "Show my top leads"];

export default function AIChatPanel() {
  const user = useAuthStore((s) => s.user);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [conversationId, setConversationId] = useState(null);
  const endRef = useRef(null);
  const chat = useAIMutation((message) => aiService.chat(message, conversationId || undefined), {
    onSuccess: (res) => {
      setConversationId(res.conversation_id);
      setMessages((m) => [...m, { role: "assistant", content: res.reply, sources: res.sources, provider: res.provider }]);
    },
    onError: (err) => setMessages((m) => [...m, { role: "assistant", content: `Sorry, I couldn't answer that: ${err?.response?.data?.error?.message || err.message}`, error: true }]),
  });

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, chat.isPending]);

  const send = (text = input) => {
    const message = text.trim();
    if (!message || chat.isPending) return;
    setMessages((m) => [...m, { role: "user", content: message }]);
    setInput("");
    chat.mutate(message);
  };

  return (
    <div className="chat card" style={{ height: "100%" }}>
      <div className="card-header">
        <Bot size={17} />
        <h3 style={{ flex: 1 }}>Inbox assistant</h3>
        {messages.length > 0 && <Button size="sm" variant="ghost" icon={Trash2} onClick={() => { setMessages([]); setConversationId(null); }}>New chat</Button>}
      </div>
      <div className="chat-messages">
        {messages.length === 0 && (
          <div className="empty" style={{ margin: "auto" }}>
            <div className="empty-icon"><Bot size={22} /></div>
            <h3>Ask anything about your inbox</h3>
            <p>Answers use your recent emails, follow-ups and leads. Email content is treated as untrusted data.</p>
            <div className="chat-suggestions">{SUGGESTIONS.map((s) => <button key={s} className="chip" onClick={() => send(s)}>{s}</button>)}</div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`chat-msg ${m.role}`}>
            <span className={`avatar avatar-sm`}>{m.role === "user" ? initials(user?.name, user?.email) : <Bot size={14} />}</span>
            <div>
              <div className="chat-bubble" style={m.error ? { borderColor: "var(--danger)" } : undefined}>{m.content}</div>
              {m.sources?.length > 0 && (
                <div className="chat-sources">
                  {m.sources.filter((s) => s.id && s.id !== "adhoc").slice(0, 5).map((s) => (
                    <Link key={s.id} to={`/inbox?email=${s.id}`} className="badge badge-outline" title={s.sender}>{s.subject || "(no subject)"}</Link>
                  ))}
                </div>
              )}
              {m.provider && <div className="muted" style={{ fontSize: 11, marginTop: 4 }}>{m.provider}</div>}
            </div>
          </div>
        ))}
        {chat.isPending && (
          <div className="chat-msg">
            <span className="avatar avatar-sm"><Bot size={14} /></span>
            <div className="chat-bubble muted">Thinking…</div>
          </div>
        )}
        <div ref={endRef} />
      </div>
      <form className="chat-input" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <input className="input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about your emails…" aria-label="Message" />
        <Button type="submit" variant="primary" icon={Send} disabled={!input.trim()} loading={chat.isPending}>Send</Button>
      </form>
    </div>
  );
}
