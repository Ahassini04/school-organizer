// A static server for the exported site, so the e2e suite tests the artifact
// that actually ships rather than the dev server.
//
// This exists instead of pointing Playwright at `next dev` for two reasons:
// `next dev` refuses to run a second instance in the same directory, so the
// suite would have to share whatever server you already had running — and if
// that one has your real Supabase credentials in .env.local it serves a
// sign-in screen, and every test fails for reasons that have nothing to do
// with the code. No dependency: node:http is enough for a folder of files.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

// fileURLToPath, not .pathname: this repo lives under a directory with a
// space in its name, and .pathname hands back "%20" which is not a real path.
const ROOT = fileURLToPath(new URL("../out/", import.meta.url));
const PORT = Number(process.env.E2E_PORT ?? 3210);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".webmanifest": "application/manifest+json",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

async function resolve(pathname) {
  // Refuse to climb out of out/ — this serves a directory, not a filesystem.
  const rel = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, "");
  let file = join(ROOT, rel);
  try {
    if ((await stat(file)).isDirectory()) file = join(file, "index.html");
    return file;
  } catch {
    // trailingSlash: true means /board maps to /board/index.html
    try {
      const withIndex = join(ROOT, rel, "index.html");
      await stat(withIndex);
      return withIndex;
    } catch {
      return null;
    }
  }
}

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, "http://localhost");
  const file = await resolve(pathname);
  if (!file) {
    res.writeHead(404, { "content-type": "text/html; charset=utf-8" });
    res.end(await readFile(join(ROOT, "404.html")).catch(() => "not found"));
    return;
  }
  res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
  res.end(await readFile(file));
}).listen(PORT, "127.0.0.1", () => {
  console.log(`serving out/ on http://127.0.0.1:${PORT}`);
});
