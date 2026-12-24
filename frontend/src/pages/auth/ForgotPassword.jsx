import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import AuthLayout from "../../components/layout/AuthLayout.jsx";
import Input from "../../components/common/Input.jsx";
import Button from "../../components/common/Button.jsx";
import { authService } from "../../services/authService.js";
import { getErrorMessage } from "../../services/api.js";
import { toast } from "../../store/notificationStore.js";

export default function ForgotPassword() {
  const [params] = useSearchParams();
  const token = params.get("token");
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const request = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      setResult(await authService.forgotPassword(email));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const reset = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await authService.resetPassword(token, password);
      toast.success("Password updated", "Sign in with your new password.");
      navigate("/login", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <div>
        <h2>{token ? "Choose a new password" : "Reset your password"}</h2>
        <p className="muted">{token ? "Signing in again will be required on all devices." : "We'll email you a link to reset it."}</p>
      </div>
      {error && <div className="alert alert-error">{error}</div>}
      {token ? (
        <form className="stack" onSubmit={reset}>
          <Input label="New password" type="password" required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} hint="At least 8 characters with a letter and a number." />
          <Button type="submit" variant="primary" size="lg" block loading={loading}>Update password</Button>
        </form>
      ) : result ? (
        <div className="stack">
          <div className="alert alert-success">{result.message}</div>
          {result.devResetUrl && (
            <div className="demo-box">
              Development mode (no SMTP configured): <a href={result.devResetUrl}>open the reset link</a>
            </div>
          )}
        </div>
      ) : (
        <form className="stack" onSubmit={request}>
          <Input label="Email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Button type="submit" variant="primary" size="lg" block loading={loading}>Send reset link</Button>
        </form>
      )}
      <p className="muted" style={{ textAlign: "center" }}><Link to="/login">Back to sign in</Link></p>
    </AuthLayout>
  );
}
