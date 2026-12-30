// Any host with an OpenAI-style chat endpoint works. All settings come from the environment, never from the repo.
//   AGENTS_API_URL       base address, ending before /chat/completions
//   AGENTS_API_KEY       the host's key
//   AGENTS_HOST          company name shown to the writer before anything is sent
//   AGENTS_MODEL_PREFIX  optional text the host puts before model names
const env = (name) => (process.env[name] || "").trim();
export const host = () => (env("AGENTS_API_URL") && env("AGENTS_API_KEY") ? env("AGENTS_HOST") : "");

export async function call({ model, system, user }, onUsage) {
  const response = await fetch(`${env("AGENTS_API_URL").replace(/\/+$/, "")}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env("AGENTS_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: env("AGENTS_MODEL_PREFIX") + model, temperature: 0.2, max_completion_tokens: 2500, response_format: { type: "json_object" },
      ...(model.startsWith("openai/") ? { reasoning_effort: "low" } : { chat_template_kwargs: { enable_thinking: false } }),
      messages: [{ role: "system", content: system }, { role: "user", content: user }] }),
    signal: AbortSignal.timeout(25000),
  });
  if (!response.ok) throw Object.assign(new Error(`model service ${response.status}`), { status: response.status });
  const reply = await response.json();
  onUsage?.(model, reply.usage);
  return reply.choices[0].message.content || "";
}
