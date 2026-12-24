import { ArrowDown, ArrowRight, ArrowUpRight, BrainCircuit, Check, Inbox, ListChecks, MailCheck, ShieldCheck, Sparkles, Workflow, Zap } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuthStore } from "../store/authStore.js";

const features = [
  {
    icon: BrainCircuit,
    title: "Know what matters",
    description: "See priority, sentiment, and key details at a glance instead of sorting through every message.",
    tone: "violet",
  },
  {
    icon: Workflow,
    title: "Automate the busywork",
    description: "Build workflows that organize email, capture leads, and remind your team to follow up.",
    tone: "blue",
  },
  {
    icon: ShieldCheck,
    title: "Stay in control",
    description: "Keep people in the loop with review steps and safeguards for important outbound actions.",
    tone: "green",
  },
];

const steps = [
  { number: "01", title: "Connect your inbox", description: "Bring Gmail, Outlook, or your team mailbox into one focused workspace." },
  { number: "02", title: "Let AI organize", description: "Get useful context and priorities while your team stays in control." },
  { number: "03", title: "Make work flow", description: "Turn repeatable email tasks into clear, manageable automations." },
];

const capabilities = [
  {
    icon: BrainCircuit,
    title: "Sort the signal from the noise",
    description: "Get useful priority, category, and sentiment cues, so urgent requests and important conversations are easier to spot.",
  },
  {
    icon: MailCheck,
    title: "Catch up on long conversations",
    description: "Turn lengthy threads into concise summaries and surface the context your team needs before it replies.",
  },
  {
    icon: ListChecks,
    title: "Keep follow-through visible",
    description: "Capture potential leads, track follow-ups, and keep the next action connected to the conversation that started it.",
  },
  {
    icon: ShieldCheck,
    title: "Automate with people in control",
    description: "Use workflow rules for repeatable tasks, with review steps and safeguards around important outbound email.",
  },
];

export default function Home() {
  const status = useAuthStore((state) => state.status);
  const signedIn = status === "authenticated";
  const primaryHref = signedIn ? "/dashboard" : "/register";
  const primaryLabel = signedIn ? "Open your workspace" : "Get started";

  return (
    <main className="home-page">
      <header className="home-nav">
        <Link className="home-brand" to="/" aria-label="MailAI home">
          <img src="/mailai-mark.png" alt="" />
          <span><strong>MailAI</strong><small>Smarter Emails. Smarter You.</small></span>
        </Link>
        <nav className="home-nav-links" aria-label="Main navigation">
          <a href="#features">Features</a>
          <a href="#how-it-works">How it works</a>
        </nav>
        <div className="home-nav-actions">
          {signedIn ? (
            <Link className="home-signin" to="/dashboard">Dashboard</Link>
          ) : (
            <Link className="home-signin" to="/login">Sign in</Link>
          )}
          <Link className="home-nav-cta" to={primaryHref}>{primaryLabel}<ArrowUpRight size={15} /></Link>
        </div>
      </header>

      <section className="home-hero">
        <div className="home-hero-copy">
          <div className="home-eyebrow"><Sparkles size={14} /> THE SMARTER EMAIL WORKSPACE</div>
          <h1>Make room for work that <span>moves you forward.</span></h1>
          <p className="home-hero-description">
            MailAI brings your inbox, helpful AI, and everyday workflows together—so your team can spend less time managing email and more time making progress.
          </p>
          <div className="home-hero-actions">
            <Link className="home-primary-button" to={primaryHref}>{primaryLabel}<ArrowRight size={17} /></Link>
            <a className="home-secondary-button" href="#how-it-works"><span><ArrowDown size={15} /></span> See how it works</a>
          </div>
          <div className="home-integrations">
            <span className="home-integrations-label">Works with</span>
            <span className="home-integration-pill">Gmail</span>
            <span className="home-integration-pill">Outlook</span>
            <span className="home-integration-pill">Team inbox</span>
          </div>
        </div>

        <div className="home-visual-wrap" aria-hidden="true">
          <div className="home-glow" />
          <div className="home-preview">
            <div className="home-preview-top">
              <div className="home-preview-brand"><span className="home-preview-mark"><Inbox size={13} /></span> MailAI <span className="home-workspace-label">/ Workspace</span></div>
              <span className="home-sync"><i /> All caught up</span>
            </div>
            <div className="home-preview-body">
              <div className="home-preview-sidebar">
                <div className="home-preview-nav active"><Inbox size={13} /> Inbox <span>8</span></div>
                <div className="home-preview-nav">Priority</div>
                <div className="home-preview-nav">Sent</div>
                <div className="home-preview-nav">Follow-ups</div>
                <div className="home-preview-label">WORKSPACE</div>
                <div className="home-preview-nav">Automations</div>
              </div>
              <div className="home-preview-inbox">
                <div className="home-preview-heading"><div><strong>Good morning, Alex</strong><small>Here’s what needs your attention.</small></div><span className="home-ai-chip"><Sparkles size={11} /> AI sorted</span></div>
                <div className="home-preview-email featured">
                  <span className="home-email-avatar avatar-violet">MC</span>
                  <span className="home-email-copy"><b>Maya Chen</b><strong>Partnership proposal</strong><small>Shared the updated plan for next quarter…</small></span>
                  <span className="home-priority">High</span>
                </div>
                <div className="home-preview-email">
                  <span className="home-email-avatar avatar-blue">JR</span>
                  <span className="home-email-copy"><b>Jordan Rivera</b><strong>Re: Product walkthrough</strong><small>Thursday afternoon works well for us…</small></span>
                </div>
                <div className="home-preview-email">
                  <span className="home-email-avatar avatar-amber">AC</span>
                  <span className="home-email-copy"><b>Acme Billing</b><strong>Your monthly statement</strong><small>Your latest statement is ready to review…</small></span>
                </div>
              </div>
              <aside className="home-preview-insight">
                <span className="home-insight-icon"><Sparkles size={14} /></span>
                <b>Inbox brief</b>
                <p>A few things to focus on today.</p>
                <div className="home-insight-line"><span className="insight-dot dot-violet" /> 2 high-priority messages</div>
                <div className="home-insight-line"><span className="insight-dot dot-blue" /> 1 follow-up to review</div>
                <div className="home-insight-divider" />
                <div className="home-insight-safe"><Check size={12} /> You approve what gets sent</div>
              </aside>
            </div>
            <div className="home-preview-bottom"><span><i /> AI assistant ready</span><span>Workspace protected <ShieldCheck size={12} /></span></div>
          </div>
          <div className="home-float-card"><span className="home-float-icon"><Zap size={15} /></span><span><b>Less busywork</b><small>More meaningful work</small></span><Check size={15} className="home-float-check" /></div>
        </div>
      </section>

      <section className="home-feature-section" id="features">
        <div className="home-section-heading">
          <span className="home-section-kicker">A BETTER WAY TO WORK</span>
          <h2>Email that works <span>with your team.</span></h2>
          <p>One calm, connected place to understand messages and move work forward.</p>
        </div>
        <div className="home-feature-grid">
          {features.map(({ icon: Icon, title, description, tone }) => (
            <article className="home-feature-card" key={title}>
              <div className={`home-feature-icon ${tone}`}><Icon size={20} /></div>
              <h3>{title}</h3>
              <p>{description}</p>
              <a href="#how-it-works">Explore the workflow <ArrowRight size={14} /></a>
            </article>
          ))}
        </div>
      </section>

      <section className="home-capabilities-section" aria-labelledby="home-capabilities-title">
        <div className="home-capabilities-heading">
          <div>
            <span className="home-section-kicker">MORE THAN A SHARED INBOX</span>
            <h2 id="home-capabilities-title">A clearer path from <span>message to action.</span></h2>
          </div>
          <p>MailAI connects the small steps around email—understanding a message, deciding what matters, and making sure the right person follows through.</p>
        </div>
        <div className="home-capabilities-grid">
          {capabilities.map(({ icon: Icon, title, description }, index) => (
            <article className="home-capability" key={title}>
              <span className="home-capability-number">0{index + 1}</span>
              <div className="home-capability-icon"><Icon size={18} /></div>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="home-how-section" id="how-it-works">
        <div className="home-how-intro">
          <span className="home-section-kicker">SIMPLE BY DESIGN</span>
          <h2>From inbox overload to <span>in control.</span></h2>
          <p>Start with the email you already use. Add intelligence and automation at your own pace.</p>
          <Link className="home-text-link" to={primaryHref}>{primaryLabel}<ArrowRight size={15} /></Link>
        </div>
        <div className="home-steps">
          {steps.map(({ number, title, description }) => (
            <article className="home-step" key={number}>
              <span className="home-step-number">{number}</span>
              <div><h3>{title}</h3><p>{description}</p></div>
              <span className="home-step-check"><Check size={14} /></span>
            </article>
          ))}
        </div>
      </section>

      <section className="home-bottom-cta">
        <div className="home-bottom-orb" />
        <div className="home-bottom-copy">
          <span className="home-section-kicker">YOUR NEXT CLEAR INBOX STARTS HERE</span>
          <h2>Make email feel manageable again.</h2>
          <p>Bring your team’s messages and everyday work into one thoughtful workspace.</p>
        </div>
        <Link className="home-primary-button" to={primaryHref}>{primaryLabel}<ArrowUpRight size={16} /></Link>
      </section>

      <footer className="home-footer">
        <Link className="home-footer-brand" to="/">MailAI</Link>
        <span>Smarter Emails. Smarter You.</span>
        <div><Link to="/login">Sign in</Link><Link to="/register">Create an account</Link></div>
        <small>© {new Date().getFullYear()} MailAI</small>
      </footer>
    </main>
  );
}
