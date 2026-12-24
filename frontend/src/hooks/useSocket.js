import { useEffect } from "react";
import { io } from "socket.io-client";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "../store/authStore.js";
import { toast } from "../store/notificationStore.js";

let socket = null;

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}

/** Live updates: new mail, AI classification, workflow runs and notifications refresh the relevant queries. */
export function useSocket() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const orgId = useAuthStore((s) => s.organization?._id);
  const qc = useQueryClient();

  useEffect(() => {
    if (!accessToken || !orgId) return undefined;
    disconnectSocket();
    const options = { path: "/socket.io", auth: { token: accessToken, organizationId: orgId }, transports: ["websocket", "polling"] };
    socket = import.meta.env.VITE_SOCKET_URL ? io(import.meta.env.VITE_SOCKET_URL, options) : io(options);

    const refresh = (...keys) => keys.forEach((key) => qc.invalidateQueries({ queryKey: key }));
    socket.on("email:new", () => refresh(["emails"], ["analytics"]));
    socket.on("email:updated", () => refresh(["emails"]));
    socket.on("email:sent", () => refresh(["emails"], ["analytics"]));
    socket.on("lead:new", () => refresh(["leads"]));
    socket.on("followups:updated", () => refresh(["followups"]));
    socket.on("workflow:executed", () => refresh(["workflows"]));
    socket.on("mailbox:synced", () => refresh(["emails"], ["integrations"], ["mailboxes"]));
    socket.on("notification:new", (n) => {
      refresh(["notifications"]);
      toast[n.severity === "error" ? "error" : n.severity === "warning" ? "warning" : n.severity === "success" ? "success" : "info"](n.title, n.message);
    });
    return () => disconnectSocket();
  }, [accessToken, orgId, qc]);
}
