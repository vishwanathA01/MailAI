import { useEffect } from "react";
import AppRoutes from "./routes/AppRoutes.jsx";
import Toasts from "./components/common/Toasts.jsx";
import ErrorBoundary from "./components/common/ErrorBoundary.jsx";
import { bootstrapSession } from "./hooks/useAuth.js";

let bootstrapped = false;

export default function App() {
  useEffect(() => {
    // Guard against React StrictMode double-invoking effects (would rotate the refresh token twice).
    if (bootstrapped) return;
    bootstrapped = true;
    bootstrapSession();
  }, []);

  return (
    <>
      <ErrorBoundary>
        <AppRoutes />
      </ErrorBoundary>
      <Toasts />
    </>
  );
}
