import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const target = env.VITE_API_PROXY_TARGET || "http://localhost:5100";
  return {
    plugins: [react()],
    server: {
      port: Number(env.VITE_PORT) || 5173,
      // Same-origin proxy: the refresh-token cookie and Socket.IO work without CORS in development.
      proxy: {
        "/api": { target, changeOrigin: true },
        "/socket.io": { target, ws: true, changeOrigin: true },
      },
    },
    preview: { port: Number(env.VITE_PORT) || 4173 },
    build: { sourcemap: false, chunkSizeWarningLimit: 900 },
  };
});
