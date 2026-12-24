import AIChatPanel from "../components/ai/AIChatPanel.jsx";

export default function AIChat() {
  return (
    <div className="page" style={{ height: "calc(100vh - 58px)", display: "flex", flexDirection: "column" }}>
      <div className="page-header" style={{ marginBottom: 14 }}>
        <div>
          <h1>AI Assistant</h1>
          <p>Ask questions about your inbox, follow-ups and pipeline.</p>
        </div>
      </div>
      <div style={{ flex: 1, minHeight: 0 }}>
        <AIChatPanel />
      </div>
    </div>
  );
}
