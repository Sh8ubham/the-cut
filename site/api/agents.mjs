import { parseInput, runCrew } from "./_crew.mjs";
import { call, host } from "./_host.mjs";

// Light brake per visitor. On a free plan, the host's own daily limit is the hard stop.
const seen = new Map();
function tooMany(ip, now = Date.now()) {
  const recent = (seen.get(ip) || []).filter((t) => now - t < 600000);
  if (recent.length >= 5) return true;
  if (seen.size > 5000) seen.clear();
  seen.set(ip, [...recent, now]);
  return false;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "GET") return res.status(200).json({ host: host() });
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  if (!host()) return res.status(503).json({ error: "off" });
  const input = parseInput(req.body);
  if (!input) return res.status(400).json({ error: "input" });
  if (tooMany(String(req.headers["x-forwarded-for"] || "").split(",")[0])) return res.status(429).json({ error: "busy" });
  res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
  const report = (event) => res.write(JSON.stringify(event) + "\n");
  try { await runCrew(input, call, report); report({ agent: "done" }); }
  catch (error) {
    console.error("crew stopped:", error.status || "", error.message); // never the scene itself
    report({ agent: "error", busy: error.status === 429 });
  }
  res.end();
}
