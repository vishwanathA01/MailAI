import { Navigate, useLocation } from "react-router-dom";
import { useAuthStore, hasRole } from "../store/authStore.js";
import { PageLoader } from "../components/common/Loader.jsx";

export default function ProtectedRoute({ children, minRole }) {
  const { status, role } = useAuthStore();
  const location = useLocation();
  if (status === "loading") return <PageLoader />;
  if (status !== "authenticated") return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (minRole && !hasRole(role, minRole)) return <Navigate to="/dashboard" replace />;
  return children;
}
