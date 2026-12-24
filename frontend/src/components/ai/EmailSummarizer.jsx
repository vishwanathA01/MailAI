import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw, ShieldAlert, Sparkles } from "lucide-react";
import Button from "../common/Button.jsx";
import PriorityBadge from "./PriorityBadge.jsx";
import SentimentIndicator from "./SentimentIndicator.jsx";
import { aiService } from "../../services/aiService.js";
import { useAIMutation } from "../../hooks/useAI.js";
import { toast } from "../../store/notificationStore.js";
import { titleCase } from "../../utils/format.js";

/** AI insights for one email plus an on-demand thread summary. */
export default function EmailSummarizer({ email, canEdit }) {
  const qc = useQueryClient();
  const [threadSummary, setThreadSummary] = useState(null);
  const classify = useAIMutation(() => aiService.classify(email._id), {
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["emails"] });
      toast.success("Email analyzed");
    },
  });
  const summarizeThread = useAIMutation(() => aiService.summarizeThread(email.threadId), { onSuccess: setThreadSummary });
  const ai = email.ai || {};
  const analyzed = Boolean(ai.classifiedAt);

  return (
    <div className="ai-panel">
      <div className="ai-panel-title">
        <Sparkles size={16} /> AI insights
        <span className="spacer" />
        {canEdit && (
          <Button size="sm" variant="ghost" icon={RefreshCw} loading={classify.isPending} onClick={() => classify.mutate()}>
            {analyzed ? "Re-analyze" : "Analyze"}
          </Button>
        )}
      </div>
      {!analyzed ? (
        <p className="muted small">This email has not been analyzed yet. Classification runs automatically when the AI service is online.</p>
      ) : (
        <div className="stack-sm">
          <div className="row-wrap">
            <PriorityBadge priority={ai.priority} />
            <SentimentIndicator sentiment={ai.sentiment} />
            {ai.category && <span className="badge badge-outline">{titleCase(ai.category)}</span>}
            {ai.isLead && <span className="badge badge-green">Lead · score {ai.leadScore}</span>}
            {ai.isSpam && <span className="badge badge-red">Likely spam</span>}
            <span className="muted small">via {ai.source}</span>
          </div>
          {["medium", "high"].includes(ai.injectionRisk) && (
            <div className="alert alert-warning">
              <ShieldAlert size={16} />
              <span>This email contains text that looks like instructions aimed at AI tools ({ai.injectionRisk} risk). Automated replies are held for review.</span>
            </div>
          )}
          {ai.summary && <p>{ai.summary}</p>}
          {ai.actionItems?.length > 0 && (
            <div>
              <strong className="small">Action items</strong>
              <ul>{ai.actionItems.map((a) => <li key={a}>{a}</li>)}</ul>
            </div>
          )}
        </div>
      )}
      {email.threadId && (
        <div style={{ marginTop: 10 }}>
          {threadSummary ? (
            <div className="card card-body stack-sm">
              <strong className="small">Thread summary ({threadSummary.message_count} messages)</strong>
              <p>{threadSummary.summary}</p>
              {threadSummary.action_items?.length > 0 && <ul>{threadSummary.action_items.map((a) => <li key={a}>{a}</li>)}</ul>}
            </div>
          ) : (
            <Button size="sm" loading={summarizeThread.isPending} onClick={() => summarizeThread.mutate()}>Summarize thread</Button>
          )}
        </div>
      )}
    </div>
  );
}
