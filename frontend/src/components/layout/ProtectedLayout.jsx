import MainLayout from "./MainLayout.jsx";
import { useSocket } from "../../hooks/useSocket.js";

/** Authenticated shell: keeps the realtime connection open while the user is signed in. */
export default function ProtectedLayout() {
  useSocket();
  return <MainLayout />;
}
