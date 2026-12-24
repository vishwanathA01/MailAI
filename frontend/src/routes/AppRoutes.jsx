import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./ProtectedRoute.jsx";
import PublicRoute from "./PublicRoute.jsx";
import ProtectedLayout from "../components/layout/ProtectedLayout.jsx";
import Loader from "../components/common/Loader.jsx";
import Login from "../pages/auth/Login.jsx";
import Register from "../pages/auth/Register.jsx";
import ForgotPassword from "../pages/auth/ForgotPassword.jsx";
import VerifyEmail from "../pages/auth/VerifyEmail.jsx";

const Home = lazy(() => import("../pages/Home.jsx"));
const Dashboard = lazy(() => import("../pages/Dashboard.jsx"));
const Inbox = lazy(() => import("../pages/Inbox.jsx"));
const Starred = lazy(() => import("../pages/Starred.jsx"));
const Sent = lazy(() => import("../pages/Sent.jsx"));
const Drafts = lazy(() => import("../pages/Drafts.jsx"));
const Scheduled = lazy(() => import("../pages/Scheduled.jsx"));
const Leads = lazy(() => import("../pages/Leads.jsx"));
const Contacts = lazy(() => import("../pages/Contacts.jsx"));
const FollowUps = lazy(() => import("../pages/FollowUps.jsx"));
const Campaigns = lazy(() => import("../pages/Campaigns.jsx"));
const Workflows = lazy(() => import("../pages/Workflows.jsx"));
const AIStudio = lazy(() => import("../pages/AIStudio.jsx"));
const AIChat = lazy(() => import("../pages/AIChat.jsx"));
const Analytics = lazy(() => import("../pages/Analytics.jsx"));
const Notifications = lazy(() => import("../pages/Notifications.jsx"));
const TeamManagement = lazy(() => import("../pages/TeamManagement.jsx"));
const Integrations = lazy(() => import("../pages/Integrations.jsx"));
const Settings = lazy(() => import("../pages/Settings.jsx"));

const page = (Component) => (
  <Suspense fallback={<Loader />}>
    <Component />
  </Suspense>
);

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={page(Home)} />
      <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
      <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
      <Route path="/forgot-password" element={<PublicRoute allowAuthenticated><ForgotPassword /></PublicRoute>} />
      <Route path="/verify-email" element={<PublicRoute allowAuthenticated><VerifyEmail /></PublicRoute>} />

      <Route element={<ProtectedRoute><ProtectedLayout /></ProtectedRoute>}>
        <Route path="/dashboard" element={page(Dashboard)} />
        <Route path="/inbox" element={page(Inbox)} />
        <Route path="/starred" element={page(Starred)} />
        <Route path="/sent" element={page(Sent)} />
        <Route path="/drafts" element={page(Drafts)} />
        <Route path="/scheduled" element={page(Scheduled)} />
        <Route path="/leads" element={page(Leads)} />
        <Route path="/contacts" element={page(Contacts)} />
        <Route path="/followups" element={page(FollowUps)} />
        <Route path="/campaigns" element={page(Campaigns)} />
        <Route path="/workflows" element={page(Workflows)} />
        <Route path="/ai-studio" element={page(AIStudio)} />
        <Route path="/assistant" element={page(AIChat)} />
        <Route path="/analytics" element={page(Analytics)} />
        <Route path="/notifications" element={page(Notifications)} />
        <Route path="/team" element={page(TeamManagement)} />
        <Route path="/integrations" element={page(Integrations)} />
        <Route path="/settings" element={page(Settings)} />
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
