import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import { cp, readFile, stat } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));

// Where the site lives. Cloudflare's builds set WORKERS_CI. For a custom domain, change the first address.
const address = new URL(process.env.SITE_URL || (process.env.WORKERS_CI
  ? "https://source-material.megamind-labs.workers.dev"
  : "https://gitcamy.github.io/design-database"));
const base = address.pathname;

// The library itself (component folders, previews, index.json) stays at the repo root, so people and
// tools can read it from GitHub. This serves those files in dev and copies them into the build
// unchanged, which keeps every existing demo.html link working.
const served = ["components", "docs/previews", "docs/share", "index.json"];
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".jsx": "text/javascript", ".ts": "text/javascript",
  ".tsx": "text/javascript", ".json": "application/json", ".md": "text/plain; charset=utf-8", ".png": "image/png",
  ".jpg": "image/jpeg", ".mp4": "video/mp4" };

const library = {
  name: "library-files",
  hooks: {
    "astro:config:setup": ({ updateConfig }) => updateConfig({
      vite: {
        plugins: [{
          name: "serve-library",
          configureServer(server) {
            server.middlewares.use(async (req, res, next) => {
              let path = decodeURIComponent(new URL(req.url, "http://x").pathname);
              if (base !== "/" && path.startsWith(base)) path = path.slice(base.length);
              path = path.replace(/^\/+/, "");
              const type = types[extname(path)];
              if (!type || path.includes("..") || !served.some((s) => path === s || path.startsWith(s + "/"))) return next();
              if (req.headers["sec-fetch-dest"] === "script" && path.endsWith(".jsx")) return next();
              try {
                await stat(join(root, path));
                res.setHeader("content-type", type);
                res.end(await readFile(join(root, path)));
              } catch { next(); }
            });
          },
        }],
      },
    }),
    "astro:build:done": async ({ dir }) => {
      for (const s of served) await cp(join(root, s), join(fileURLToPath(dir), s), { recursive: true });
    },
  },
};

export default defineConfig({
  site: address.origin,
  base,
  srcDir: "./site",
  publicDir: "./site/public",
  integrations: [react(), library],
  devToolbar: { enabled: false },
});
