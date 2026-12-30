import { parseInput, runCrew } from "./_crew.mjs";

// Any host with an OpenAI-style chat endpoint works. All settings come from the environment, never from the repo.
//   AGENTS_API_URL       base address, ending before /chat/completions
//   AGENTS_API_KEY       the host's key
//   AGENTS_HOST          company name shown to the writer before anything is sent
//   AGENTS_MODEL_PREFIX  optional text the host puts before model names
const env = (name) => (process.env[name] || "").trim();
const host = () => (env("AGENTS_API_URL") && env("AGENTS_API_KEY") ? env("AGENTS_HOST") : "");

async function call({ model, system, user }) {
  const response = await fetch(`${env("AGENTS_API_URL").replace(/\/+$/, "")}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env("AGENTS_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: env("AGENTS_MODEL_PREFIX") + model, temperature: 0.2, max_completion_tokens: 1500, response_format: { type: "json_object" },
      ...(model.startsWith("openai/") ? { reasoning_effort: "low" } : {}),
      messages: [{ role: "system", content: system }, { role: "user", content: user }] }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw Object.assign(new Error(`model service ${response.status}`), { status: response.status });
  return (await response.json()).choices[0].message.content || "";
}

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
