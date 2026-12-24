import { useState } from "react";
import { MailWarning } from "lucide-react";
import { authService } from "../../services/authService.js";
import { toast } from "../../store/notificationStore.js";
import { getErrorMessage } from "../../services/api.js";

export default function VerificationBanner() {
  const [hidden, setHidden] = useState(false);
  const [devUrl, setDevUrl] = useState(null);
  if (hidden) return null;
  const resend = async () => {
    try {
      const res = await authService.resendVerification();
      setDevUrl(res.devVerificationUrl || null);
      toast.success("Verification email sent", res.devVerificationUrl ? "Development mode: use the link in the banner." : undefined);
    } catch (err) {
      toast.error("Could not send email", getErrorMessage(err));
    }
  };
  return (
    <div style={{ padding: "12px 24px 0" }}>
      <div className="alert alert-warning">
        <MailWarning size={16} />
        <span style={{ flex: 1 }}>
          Please verify your email address.{" "}
          <button className="btn btn-sm" onClick={resend}>Resend link</button>
          {devUrl && (
            <>
              {" "}<a href={devUrl}>Open verification link</a>
            </>
          )}
        </span>
        <button className="btn btn-ghost btn-sm" onClick={() => setHidden(true)}>Dismiss</button>
      </div>
    </div>
  );
}
