import { parseInput, runCrew } from "./_crew.mjs";

const URL = `${process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1"}/chat/completions`;
const key = () => process.env.GROQ_API_KEY;

async function call({ model, system, user }) {
  const response = await fetch(URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model, temperature: 0.2, max_completion_tokens: 1500, response_format: { type: "json_object" },
      ...(model.startsWith("openai/") ? { reasoning_effort: "low" } : {}),
      messages: [{ role: "system", content: system }, { role: "user", content: user }] }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw Object.assign(new Error(`model service ${response.status}`), { status: response.status });
  return (await response.json()).choices[0].message.content || "";
}

// Light brake per visitor. The free plan's own daily limit is the hard stop, so this can never cost money.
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
  if (req.method === "GET") return res.status(200).json({ on: Boolean(key()) });
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  if (!key()) return res.status(503).json({ error: "off" });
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
