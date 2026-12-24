import { Navigate } from "react-router-dom";
import { useAuthStore } from "../store/authStore.js";
import { PageLoader } from "../components/common/Loader.jsx";

/** Auth pages: signed-in users are sent to the app. */
export default function PublicRoute({ children, allowAuthenticated = false }) {
  const status = useAuthStore((s) => s.status);
  if (status === "loading") return <PageLoader />;
  if (status === "authenticated" && !allowAuthenticated) return <Navigate to="/dashboard" replace />;
  return children;
}
