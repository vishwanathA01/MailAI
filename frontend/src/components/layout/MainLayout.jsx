import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar.jsx";
import Header from "./Header.jsx";
import EmailComposer from "../inbox/EmailComposer.jsx";
import { useWorkspaceStore } from "../../store/workspaceStore.js";
import { useAuthStore } from "../../store/authStore.js";
import VerificationBanner from "./VerificationBanner.jsx";
import ErrorBoundary from "../common/ErrorBoundary.jsx";
import { useLocation } from "react-router-dom";

export default function MainLayout() {
  const { mobileNavOpen, setMobileNav } = useWorkspaceStore();
  const user = useAuthStore((s) => s.user);
  const { pathname } = useLocation();
  return (
    <div className="app-shell">
      <Sidebar />
      {mobileNavOpen && <div className="modal-backdrop" style={{ zIndex: 25 }} onClick={() => setMobileNav(false)} />}
      <div className="main-area">
        <Header />
        <main className="content" id="main">
          {user && !user.isEmailVerified && <VerificationBanner />}
          <ErrorBoundary key={pathname}>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
      <EmailComposer />
    </div>
  );
}
