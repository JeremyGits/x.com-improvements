import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

type ProxyOutgoing = {
  writeHead?: (
    code: number,
    hdrs?: Record<string, string | number | readonly string[]>
  ) => void;
  end?: (chunk?: string | Buffer) => void;
  headersSent?: boolean;
};

/** When the API isn't listening, return JSON instead of a confusing HTML proxy error. */
function safeProxyFailure(res: unknown) {
  const r = res as ProxyOutgoing | undefined;
  if (typeof r?.writeHead === "function" && !r.headersSent) {
    try {
      r.writeHead(503, { "Content-Type": "application/json" });
      r.end?.(JSON.stringify({ error: "backend_unavailable", backend: "http://localhost:3847" }));
    } catch {
      /* ignored */
    }
  }
}

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": {
        target: "http://localhost:3847",
        changeOrigin: true,
        configure(proxy) {
          proxy.on("error", (_err, _req, res) => {
            safeProxyFailure(res);
          });
        }
      }
    }
  }
});
