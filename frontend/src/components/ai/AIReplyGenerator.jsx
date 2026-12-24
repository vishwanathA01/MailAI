import { useState } from "react";
import { Wand2 } from "lucide-react";
import Button from "../common/Button.jsx";
import { Select } from "../common/Input.jsx";
import { aiService, TONES } from "../../services/aiService.js";
import { useAIMutation } from "../../hooks/useAI.js";
import { useEmailStore } from "../../store/emailStore.js";
import { formatRecipients } from "../../utils/format.js";

export default function AIReplyGenerator({ email }) {
  const [tone, setTone] = useState("professional");
  const [instructions, setInstructions] = useState("");
  const [draft, setDraft] = useState(null);
  const openComposer = useEmailStore((s) => s.openComposer);
  const generate = useAIMutation(() => aiService.reply(email._id, { tone, instructions }), { onSuccess: setDraft });

  const use = () =>
    openComposer({
      to: formatRecipients([email.from]),
      subject: draft.subject,
      bodyText: draft.body,
      inReplyToEmailId: email._id,
    });

  return (
    <div className="card">
      <div className="card-header">
        <Wand2 size={16} />
        <h3>AI reply</h3>
      </div>
      <div className="card-body stack">
        <div className="row-wrap">
          <div style={{ width: 170 }}>
            <Select value={tone} onChange={(e) => setTone(e.target.value)} options={TONES.map((t) => ({ value: t, label: t[0].toUpperCase() + t.slice(1) }))} aria-label="Tone" />
          </div>
          <input className="input" style={{ flex: 1, minWidth: 200 }} placeholder="Optional: what should the reply say? e.g. offer a call on Tuesday" value={instructions} onChange={(e) => setInstructions(e.target.value)} />
          <Button variant="primary" icon={Wand2} loading={generate.isPending} onClick={() => generate.mutate()}>
            {draft ? "Regenerate" : "Generate"}
          </Button>
        </div>
        {draft && (
          <>
            <div className="mail-message" style={{ padding: 14, whiteSpace: "pre-wrap" }}>{draft.body}</div>
            <div className="row">
              <span className="muted small">Generated with {draft.provider}. Review before sending.</span>
              <span className="spacer" />
              <Button variant="primary" onClick={use}>Edit & send</Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
