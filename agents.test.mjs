import test from "node:test";
import assert from "node:assert/strict";
import * as crew from "./site/api/_crew.mjs";
import { SAMPLES } from "./site/samples.js";
import { splitScene } from "./site/core.js";
import { STRINGS } from "./site/strings.js";

const beats = splitScene(SAMPLES.de);
const body = { lang: "de", ui: "en", beats, cut: 4, question: "Wer ist die Frau?", rights: "me" };
const good = {
  listener: { left_open: true, waiting_for: "Who is behind the door?", quote: "Hier wohnt keine Mama" },
  checker: { answer: null, answer_paragraph: null, answer_quote: null, match: "yes", other_cut: null },
  scout: { story: "Jana's key no longer fits.", ending: "Jana took a step back.", ask_writer: "Is the series finished?" },
};
const roleOf = (system) => (system.includes("for the first time") ? "listener" : system.includes("You check") ? "checker" : "scout");
/** A fake model service. `replies[role]` is a list of answers, the last one repeats. */
function fake(replies = {}) {
  const log = [], left = structuredClone(replies);
  const call = async (request) => {
    const role = roleOf(request.system); log.push({ ...request, role });
    const list = left[role]; const answer = list ? (list.length > 1 ? list.shift() : list[0]) : good[role];
    if (answer?.status) throw Object.assign(new Error("service"), answer);
    return typeof answer === "string" ? answer : JSON.stringify(answer);
  };
  return { call, log };
}
const run = async (replies, over = {}) => { const f = fake(replies), out = []; await crew.runCrew(crew.parseInput({ ...body, ...over }), f.call, (e) => out.push(e)); return { out, log: f.log }; };

test("the listener never receives the text after the cut", async () => {
  const { log } = await run();
  const seen = log.find((l) => l.role === "listener"); const sent = seen.system + seen.user;
  for (const b of beats.slice(5)) assert.ok(!sent.includes(b), b);
  assert.ok(sent.includes(beats[4]));
  assert.ok(!sent.includes(body.question), "the writer's question would give the answer away");
});
test("three agents run in order on three different open models", async () => {
  const { out } = await run();
  assert.deepEqual(out.map((e) => e.agent), ["listener", "checker", "scout"]);
  assert.equal(new Set(out.map((e) => e.model)).size, 3);
});
test("an invented quote is rejected, then retried", async () => {
  const { out, log } = await run({ listener: [{ ...good.listener, quote: "Das steht nirgends im Text" }, good.listener] });
  assert.equal(out[0].quote, good.listener.quote);
  assert.match(log[1].user, /rejected: the quote is not in the story/);
});
test("a missed ending sends one other cut to a fresh listener, once", async () => {
  const { out, log } = await run({
    checker: [{ answer: "Someone else", answer_paragraph: 4, answer_quote: "Hier wohnt keine Mama", match: "no", other_cut: 3 }],
    listener: [good.listener, { ...good.listener, quote: "Drinnen ging das Radio aus" }],
  });
  assert.deepEqual(out.map((e) => e.agent), ["listener", "checker", "relisten", "scout"]);
  assert.equal(out[2].cut, 2);
  const second = log.filter((l) => l.role === "listener")[1].user;
  assert.ok(second.includes(beats[2]) && !second.includes(beats[3]));
});
test("another cut is ignored when the ending worked or the number is wrong", async () => {
  const at4 = { answer: "Someone else", answer_paragraph: 4, answer_quote: "Hier wohnt keine Mama" };
  for (const c of [{ match: "yes", other_cut: 2 }, { match: "no", other_cut: 99 }, { match: "no", other_cut: 5 }, { match: "no", other_cut: beats.length }, { ...at4, match: "no", other_cut: 4 }, { ...at4, match: "no", other_cut: 7 }])
    assert.ok(!(await run({ checker: [{ ...c }] })).out.some((e) => e.agent === "relisten"), JSON.stringify(c));
});
test("the code, not the model, decides whether the answer came before or after the cut", async () => {
  const at = async (n, quote) => (await run({ checker: [{ ...good.checker, answer: "It happens", answer_paragraph: n, answer_quote: quote }] })).out[1].answered;
  assert.equal(await at(4, "Hier wohnt keine Mama"), "before");
  assert.equal(await at(7, "die Tür öffnete sich einen Spalt"), "after");
  await assert.rejects(at(7, "Hier wohnt keine Mama"), /not in that paragraph/);
});
test("a listener who is not waiting for anything never counts as a match", async () => {
  const { out } = await run({ listener: [{ ...good.listener, left_open: false }] });
  assert.equal(out[1].match, "no");
});
test("the scout never receives the text after the cut", async () => {
  const { log } = await run(); const seen = log.find((l) => l.role === "scout"); const sent = seen.system + seen.user;
  for (const b of beats.slice(5)) assert.ok(!sent.includes(b), b);
});
test("a busy model hands over to the next one, and broken replies stop cleanly", async () => {
  const { out, log } = await run({ checker: [{ status: 429 }, good.checker] });
  assert.equal(out[1].model, crew.MODELS.checker[1]); assert.equal(log.filter((l) => l.role === "checker").length, 2);
  await assert.rejects(run({ checker: ["not json"] }));
  await assert.rejects(run({ listener: [{ status: 429 }] }), (e) => e.status === 429);
});
test("agents cannot return a score", async () => {
  const { out } = await run({ checker: [{ ...good.checker, score: 9 }], scout: [{ ...good.scout, rating: "A" }] });
  assert.ok(!JSON.stringify(out).match(/score|rating/));
});
test("bad requests are refused", () => {
  assert.ok(crew.parseInput(body));
  for (const bad of [null, {}, { ...body, lang: "xx" }, { ...body, cut: 99 }, { ...body, cut: "4" }, { ...body, question: " " }, { ...body, rights: "constructor" }, { ...body, beats: "text" }, { ...body, beats: ["a", 3, "b"] }, { ...body, beats: ["x".repeat(41000), "a", "b"] }]) assert.equal(crew.parseInput(bad), null);
  assert.equal(crew.parseInput({ ...body, ui: "zz" }).ui, "en");
});
test("long scenes keep the words next to the cut", () => {
  const long = Array.from({ length: 60 }, (_, i) => `p${i} ` + "wort ".repeat(40));
  assert.ok(crew.heard(long, 50).split(/\s+/).length <= 700); assert.ok(crew.heard(long, 50).includes("p50")); assert.ok(!crew.heard(long, 50).includes("p51"));
  assert.match(crew.numbered({ beats: long, cut: 50 }), /\[51\] p50/);
});
test("quotes match on words, not punctuation", () => {
  assert.ok(crew.isQuoted("hier wohnt keine Mama", "„Hier wohnt keine Mama“, sagte")); assert.ok(!crew.isQuoted("wohnt eine Mama", "Hier wohnt keine Mama")); assert.ok(!crew.isQuoted("…", "x"));
});
test("agent text exists in all four languages", () => {
  const shape = (o) => Object.entries(o).map(([k, v]) => (v && typeof v === "object" ? [k, shape(v)] : k));
  for (const l of ["de", "fr", "es"]) assert.deepEqual(shape(STRINGS[l].crew), shape(STRINGS.en.crew));
});
test("the endpoint stays off until a host, address and key are all set", async () => {
  const { default: handler } = await import("./site/api/agents.mjs");
  const get = async (method = "GET") => { let out; const res = { setHeader() {}, status(n) { this.code = n; return this; }, json(o) { out = { code: this.code, ...o }; } }; await handler({ method, headers: {}, body }, res); return out; };
  const names = ["AGENTS_API_URL", "AGENTS_API_KEY", "AGENTS_HOST"]; const old = names.map((n) => process.env[n]);
  try {
    for (const missing of names) { names.forEach((n) => (process.env[n] = n === missing ? "" : "x")); assert.deepEqual(await get(), { code: 200, host: "" }); assert.equal((await get("POST")).code, 503); }
    names.forEach((n) => (process.env[n] = "x")); assert.deepEqual(await get(), { code: 200, host: "x" });
  } finally { names.forEach((n, i) => (old[i] === undefined ? delete process.env[n] : (process.env[n] = old[i]))); }
});
