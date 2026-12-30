// Local server: the static site plus the agents function. Put the settings listed in site/api/agents.mjs in .env.local to turn the agents on.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
if (existsSync(".env.local")) for (const l of readFileSync(".env.local", "utf8").split(/\r?\n/)) { const m = l.match(/^([A-Z_]+)=(.*)$/); if (m) process.env[m[1]] ??= m[2].trim(); }
const { default: agents } = await import("./site/api/agents.mjs");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" };
const port = Number(process.env.PORT || 4179);
createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  if (path === "/api/agents") {
    let raw = ""; for await (const part of req) raw += part;
    try { req.body = raw ? JSON.parse(raw) : undefined; } catch { req.body = undefined; }
    res.status = (n) => { res.statusCode = n; return res; };
    res.json = (o) => { res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(o)); };
    return agents(req, res);
  }
  const file = join("site", normalize(path === "/" ? "/index.html" : path));
  if (path.startsWith("/api") || !TYPES[extname(file)]) { res.statusCode = 404; return res.end(); }
  try { const body = await readFile(file); res.setHeader("Content-Type", TYPES[extname(file)]); res.end(body); } catch { res.statusCode = 404; res.end(); }
}).listen(port, "127.0.0.1", () => console.log(`http://localhost:${port}`));
