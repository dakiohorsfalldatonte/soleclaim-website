import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

// Runs the /api functions (the demo relayer) inside the dev server, the same way Vercel runs them
// in production: each file in api/ exports GET/POST handlers that take a Request and return a Response.
function apiDevServer(): Plugin {
  return {
    name: "soleclaim-api-dev",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith("/api/")) return next();
        const name = req.url.split("?")[0].replace(/^\/api\//, "").replace(/[^a-z-]/gi, "");
        try {
          const mod = await server.ssrLoadModule(`/api/${name}.ts`);
          const method = req.method ?? "GET";
          const handler = mod[method];
          if (typeof handler !== "function") {
            res.statusCode = 405;
            return res.end(JSON.stringify({ error: `Use ${Object.keys(mod).join(" or ")}.` }));
          }
          const body = method === "GET" ? undefined : await new Promise<string>((resolve) => {
            let data = "";
            req.on("data", (c) => (data += c));
            req.on("end", () => resolve(data));
          });
          const headers = new Headers();
          for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") headers.set(k, v);
          const response: Response = await handler(new Request(`http://localhost${req.url}`, { method, headers, body }));
          res.statusCode = response.status;
          response.headers.forEach((v, k) => res.setHeader(k, v));
          res.end(await response.text());
        } catch (e) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: String(e) }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // Make server-side secrets in .env.local visible to the dev relayer (never exposed to the browser:
  // only VITE_-prefixed variables reach client code).
  Object.assign(process.env, loadEnv(mode, process.cwd(), ""));
  return {
    plugins: [react(), apiDevServer()],
    server: {
      port: 5173,
      strictPort: true,
      // Local test chain (Hardhat node) behind the same origin, so the browser needs no CORS.
      proxy: { "/rpc": { target: "http://127.0.0.1:8545", changeOrigin: true, rewrite: () => "/" } },
    },
  };
});
