import { Paperclip } from "lucide-react";
import { emailService } from "../../services/emailService.js";
import { toast } from "../../store/notificationStore.js";
import { getErrorMessage } from "../../services/api.js";

const size = (bytes = 0) => (bytes > 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`);

export default function AttachmentViewer({ email }) {
  if (!email.attachments?.length) return null;
  const download = (index, filename) =>
    emailService.downloadAttachment(email._id, index, filename).catch((err) => toast.error("Download failed", getErrorMessage(err)));
  return (
    <div className="attachments">
      {email.attachments.map((a, i) => (
        <button key={`${a.filename}-${i}`} className="attachment" onClick={() => download(i, a.filename)} title={`Download ${a.filename}`}>
          <Paperclip size={14} />
          <span className="truncate" style={{ maxWidth: 220 }}>{a.filename}</span>
          <span className="muted">{size(a.size)}</span>
        </button>
      ))}
    </div>
  );
}
