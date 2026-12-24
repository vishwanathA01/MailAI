import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CircleCheck, CircleX, Loader2 } from "lucide-react";
import AuthLayout from "../../components/layout/AuthLayout.jsx";
import { authService } from "../../services/authService.js";
import { getErrorMessage } from "../../services/api.js";
import { useAuthStore } from "../../store/authStore.js";

export default function VerifyEmail() {
  const [params] = useSearchParams();
  const token = params.get("token");
  const [state, setState] = useState({ status: token ? "loading" : "error", message: token ? "" : "Missing verification token." });
  const ran = useRef(false);
  const { status: authStatus, user, setUser } = useAuthStore();

  useEffect(() => {
    if (!token || ran.current) return;
    ran.current = true;
    authService
      .verifyEmail(token)
      .then((res) => {
        setState({ status: "success", message: `${res.email} is verified.` });
        if (user && user.email === res.email) setUser({ ...user, isEmailVerified: true });
      })
      .catch((err) => setState({ status: "error", message: getErrorMessage(err) }));
  }, [token, user, setUser]);

  return (
    <AuthLayout>
      <div className="stack" style={{ alignItems: "center", textAlign: "center" }}>
        {state.status === "loading" && <Loader2 size={36} className="spin" />}
        {state.status === "success" && <CircleCheck size={40} color="var(--success)" />}
        {state.status === "error" && <CircleX size={40} color="var(--danger)" />}
        <h2>{state.status === "loading" ? "Verifying…" : state.status === "success" ? "Email verified" : "Verification failed"}</h2>
        <p className="muted">{state.message}</p>
        <Link className="btn btn-primary" to={authStatus === "authenticated" ? "/dashboard" : "/login"}>Continue</Link>
      </div>
    </AuthLayout>
  );
}
