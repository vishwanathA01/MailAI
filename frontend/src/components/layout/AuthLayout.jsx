import { Bot, ShieldCheck, Sparkles, Workflow } from "lucide-react";
import { Link } from "react-router-dom";
import Footer from "./Footer.jsx";

export default function AuthLayout({ children }) {
  return (
    <div className="auth-page">
      <section className="auth-hero">
        <Link className="auth-brand" to="/" aria-label="Go to MailAI home">
          <img className="auth-brand-icon" src="/mailai-mark.png" alt="" />
          <span><strong>MailAI</strong><small>Smarter Emails. Smarter You.</small></span>
        </Link>
        <div>
          <h1>Your inbox, triaged and automated by AI.</h1>
          <ul>
            <li><Sparkles size={18} /> Priority, sentiment and lead scoring on every email</li>
            <li><Workflow size={18} /> No-code workflows: label, draft, follow up, capture leads</li>
            <li><Bot size={18} /> Ask your inbox anything with the AI assistant</li>
            <li><ShieldCheck size={18} /> Human approval for outbound mail and prompt-injection defense</li>
          </ul>
        </div>
        <p style={{ color: "#8ea2c3", fontSize: 13 }}>Works with Gmail, Outlook and a built-in workspace mailbox.</p>
      </section>
      <section className="auth-form-side">
        <div className="auth-card">{children}</div>
        <Footer />
      </section>
    </div>
  );
}
