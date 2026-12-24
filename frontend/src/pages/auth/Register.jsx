import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import AuthLayout from "../../components/layout/AuthLayout.jsx";
import Input from "../../components/common/Input.jsx";
import Button from "../../components/common/Button.jsx";
import { useAuth } from "../../hooks/useAuth.js";
import { authService } from "../../services/authService.js";
import { useAuthStore } from "../../store/authStore.js";
import { getErrorMessage } from "../../services/api.js";

export default function Register() {
  const [params] = useSearchParams();
  const inviteToken = params.get("invite");
  const { register } = useAuth();
  const setSession = useAuthStore((s) => s.setSession);
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", organizationName: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (inviteToken) {
        setSession(await authService.acceptInvite({ token: inviteToken, name: form.name || undefined, password: form.password }));
      } else {
        await register({ ...form, organizationName: form.organizationName || undefined });
      }
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "Registration failed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <div>
        <h2>{inviteToken ? "Join your team" : "Create your workspace"}</h2>
        <p className="muted">{inviteToken ? "Set your name and password to accept the invitation." : "Start automating your inbox in minutes."}</p>
      </div>
      {error && <div className="alert alert-error">{error}</div>}
      <form className="stack" onSubmit={submit}>
        <Input label="Full name" required={!inviteToken} autoComplete="name" value={form.name} onChange={set("name")} />
        {!inviteToken && (
          <>
            <Input label="Work email" type="email" required autoComplete="email" value={form.email} onChange={set("email")} />
            <Input label="Workspace name" placeholder="Acme Inc." value={form.organizationName} onChange={set("organizationName")} hint="You can invite teammates later." />
          </>
        )}
        <Input label="Password" type="password" required autoComplete="new-password" value={form.password} onChange={set("password")} hint="At least 8 characters with a letter and a number." />
        <Button type="submit" variant="primary" size="lg" block loading={loading}>{inviteToken ? "Accept invitation" : "Create account"}</Button>
      </form>
      <p className="muted" style={{ textAlign: "center" }}>
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </AuthLayout>
  );
}
