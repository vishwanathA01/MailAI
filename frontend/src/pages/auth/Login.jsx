import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AuthLayout from "../../components/layout/AuthLayout.jsx";
import Input from "../../components/common/Input.jsx";
import Button from "../../components/common/Button.jsx";
import { useAuth } from "../../hooks/useAuth.js";
import { getErrorMessage } from "../../services/api.js";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(form);
      navigate(location.state?.from || "/dashboard", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "Sign in failed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <div>
        <h2>Welcome back</h2>
        <p className="muted">Sign in to your workspace.</p>
      </div>
      {error && <div className="alert alert-error">{error}</div>}
      <form className="stack" onSubmit={submit}>
        <Input label="Email" type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <Input label="Password" type="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <Link to="/forgot-password" className="small">Forgot password?</Link>
        </div>
        <Button type="submit" variant="primary" size="lg" block loading={loading}>Sign in</Button>
      </form>
      <p className="muted" style={{ textAlign: "center" }}>
        New to MailPilot? <Link to="/register">Create an account</Link>
      </p>
      <div className="demo-box">
        <strong>Demo workspace:</strong> run <span className="mono">npm run seed</span> in <span className="mono">backend/</span>, then sign in with{" "}
        <button type="button" className="btn btn-sm" onClick={() => setForm({ email: "demo@mailpilot.ai", password: "Demo12345" })}>demo@mailpilot.ai</button>
      </div>
    </AuthLayout>
  );
}
