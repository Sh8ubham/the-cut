import { ROUNDS } from "./rounds.js";
import { STRINGS, NAMES, CONTINUED } from "./strings.js";
import { SAMPLES } from "./samples.js";
import { LANGS, compareCut, tally, encodeCuts, decodeCuts, splitScene, countWords, describeScene, auditionText } from "./core.js";

const app = document.getElementById("app");
const live = document.getElementById("live");
const state = { english: null, cuts: { de: [], fr: [], es: [] }, friend: {}, own: null };

/* ---------- small helpers ---------- */
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className = v;
    else if (k === "style") el.style.cssText = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...children.flat(9).filter((c) => c != null && c !== false));
  return el;
}
const inEnglish = (lang) => state.english ?? !(navigator.language || "en").toLowerCase().startsWith(lang);
const ui = (lang) => (inEnglish(lang) ? "en" : lang);
const say = (text) => { live.textContent = ""; setTimeout(() => (live.textContent = text), 50); };

function show(paper, ui, title, ...nodes) {
  stopVoice();
  document.documentElement.dataset.paper = paper;
  document.documentElement.lang = ui;
  document.title = title;
  app.replaceChildren(...nodes.flat());
}
function focusHeading() {
  const target = app.querySelector("h1,h2");
  if (target) { target.tabIndex = -1; target.focus({ preventScroll: true }); target.style.outline = "none"; }
}
function bar(lang, rerender) {
  const t = STRINGS[lang ? ui(lang) : "en"];
  return h("header", { class: "bar" },
    h("a", { class: "name", href: "#/" }, "The Cut"),
    h("div", { class: "right" },
      lang && h("button", { class: "plain", onclick: () => { state.english = !inEnglish(lang); rerender(); } }, inEnglish(lang) ? t.readOriginal : t.readIn),
      h("a", { href: "how.html" }, t.how)));
}
async function copy(text, button, t, fallback) {
  const label = button.textContent;
  try { await navigator.clipboard.writeText(text); button.textContent = t.copied; say(t.copied); setTimeout(() => (button.textContent = label), 2000); }
  catch { fallback(t.copyFailed); }
}

/* ---------- voice: the browser reads an ending, then stops ---------- */
const synth = window.speechSynthesis;
let speaking = null;
synth?.getVoices();
function stopVoice() { synth?.cancel(); speaking?.(); speaking = null; }
async function voiceFor(lang, preferLocal) {
  if (!synth) return null;
  const find = () => synth.getVoices().filter((v) => v.lang.toLowerCase().startsWith(lang)).sort((a, b) => preferLocal ? b.localService - a.localService : /natural|google|online/i.test(b.name) - /natural|google|online/i.test(a.name))[0];
  if (synth.getVoices().length) return find() || null;
  await new Promise((r) => { synth.addEventListener("voiceschanged", r, { once: true }); setTimeout(r, 1200); });
  return find() || null;
}
// `mine` marks a writer's own text: use a voice on this device, and ask before using an online one.
let onlineAllowed = false;
function listenButton(label, texts, lang, t, notice, { quiet = true, mine = false } = {}) {
  const button = h("button", { class: quiet ? "btn quiet" : "btn", type: "button", onclick: async () => {
    if (button.dataset.on) return stopVoice();
    stopVoice();
    const voice = await voiceFor(lang, mine);
    if (!voice) { notice.textContent = t.noVoice((STRINGS.en.langNames || {})[lang]); notice.hidden = false; return; }
    if (mine && !voice.localService && !onlineAllowed) { onlineAllowed = true; notice.textContent = t.onlineVoice; notice.hidden = false; return; }
    notice.hidden = true;
    const u = new SpeechSynthesisUtterance(texts.join("\n").replace(/\[…\]/g, " "));
    u.voice = voice; u.lang = voice.lang; u.rate = 0.95;
    const done = () => { button.textContent = label; delete button.dataset.on; if (speaking === done) speaking = null; };
    u.onend = u.onerror = done; speaking = done;
    button.dataset.on = "1"; button.textContent = t.stop;
    synth.speak(u);
  } }, label);
  return button;
}

/* ---------- pieces ---------- */
const pencil = (label, cls = "") => {
  const el = h("div", { class: `pencil ${cls}` });
  el.innerHTML = '<svg viewBox="0 0 300 10" preserveAspectRatio="none" aria-hidden="true"><path d="M1 6C40 2 70 8 118 5s90-3 181 1"/></svg>';
  el.append(label);
  return el;
};

/* ---------- home ---------- */
function home() {
  const opening = ROUNDS.opening;
  show("de", "en", "The Cut: where would you stop the story?",
    bar(null),
    h("main", {},
      h("section", { class: "opening" },
        h("p", { class: "last", lang: "de" }, opening.o),
        h("p", { class: "gloss" }, "“Well, and what have you decided, dear Father?” she asked hastily.")),
      h("p", { class: "stopped" }, "In January 1866 a German weekly stopped a new novel on this line. Readers waited for the next issue to hear his answer."),
      h("h1", {}, "Where would you stop the story?"),
      h("p", { class: "lead" }, "Three scenes from real serial novels. Cut each one where you think readers would have to come back, then see where the magazine cut it."),
      h("ul", { class: "wrappers" }, LANGS.map((l) => h("li", {},
        h("a", { href: `#/${l}/1`, style: `--w:${{ de: "#8ed3bf", fr: "#f8cf4a", es: "#f6a5b8" }[l]}` }, h("b", { lang: l }, NAMES[l]),
          h("span", {}, { de: "from a Leipzig weekly, 1866", fr: "from a Paris review, 1837 to 1862", es: "from a Madrid magazine, 1870" }[l]))))),
      h("p", {}, "You can read every scene in English. Writers can go straight to ", h("a", { href: "#/de/write" }, "cutting a scene of their own"), ".")),
    foot("en"));
}
const foot = () => h("footer", {}, h("p", {}, "An independent project by Kumar Shubham, not made or endorsed by Pocket FM. The novels are in the public domain and the texts come from Wikisource."));

/* ---------- a scene ---------- */
function scene(lang, n) {
  const round = ROUNDS[lang][n - 1];
  const u = ui(lang), t = STRINGS[u], eng = u === "en";
  const cut = state.cuts[lang][n - 1];
  const text = (b) => (eng ? b.e : b.o);
  const rerender = () => scene(lang, n);
  const last = round.beats.length - 1;

  const para = (b) => [h("p", { lang: eng ? "en" : lang }, text(b))];
  const omitted = (b) => (b.gap ? h("p", { class: "omitted" }, "[…]") : null);
  const choose = (i) => {
    const y = window.scrollY;
    state.cuts[lang][n - 1] = i;
    scene(lang, n);
    window.scrollTo(0, y);
    const gap = app.querySelector(".gap"), bottom = app.querySelector(".bottom");
    if (bottom) { bottom.style.setProperty("--drop", `${gap.offsetHeight}px`); bottom.classList.add("falling"); }
    gap.classList.add("opened");
    gap.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" });
    gap.querySelector(".verdict").focus({ preventScroll: true });
  };

  const head = [
    h("h1", { class: "display" }, round.title),
    h("p", { class: "source" }, `${round.author}, ${round.mag}, ${round.year}`),
    h("p", { class: "context" }, round.context[u] ?? round.context.en),
  ];
  let body;
  if (cut == null) {
    body = [
      h("p", {}, h("b", {}, t.scene(n, 3) + ". "), t.task),
      h("div", { class: "strip" }, round.beats.map((b, i) => [
        para(b),
        b.open ? h("div", { class: "nocut" }) : h("button", { class: "cutline", type: "button", onclick: () => choose(i), "aria-label": `${t.cut}: ${text(b).slice(-60)}` }, h("span", {}, t.cut)),
        omitted(b)])),
    ];
  } else {
    const c = compareCut(cut, round.cut);
    const friend = state.friend[lang]?.[n - 1];
    const marks = (i) => [
      i === round.cut && i !== cut && pencil(t.printedHere(round.when[u] ?? round.when.en)),
      i === friend && i !== cut && pencil(t.friendHere, "friend")];
    const piece = (from, to) => round.beats.slice(from, to).map((b, k) => {
      const i = from + k;
      const m = marks(i).filter(Boolean);
      return [para(b), m.length ? m : i < to - 1 && h("div", { class: "nocut" }), i < to - 1 && omitted(b)];
    });
    const notice = h("p", { class: "error", hidden: true, role: "status" });
    const ending = (i) => round.beats.slice(Math.max(0, i - 1), i + 1).map(text);
    const verdict = c.exact ? t.exact : c.distance < 0 ? t.later(-c.distance) : t.earlier(c.distance);
    body = [
      h("div", { class: "strip top" }, piece(0, cut + 1)),
      h("section", { class: "gap" },
        friend === cut && pencil(t.friendHere, "friend"),
        h("p", { class: "display", lang: eng ? "en" : lang }, CONTINUED[u]),
        h("p", { class: "verdict", tabindex: "-1", style: "outline:none" }, verdict),
        h("p", { class: "note" }, round.note[u] ?? round.note.en),
        h("div", { class: "row" },
          n < 3 ? h("a", { class: "btn", href: `#/${lang}/${n + 1}` }, t.next) : h("a", { class: "btn", href: `#/${lang}/end` }, t.finish),
          listenButton(t.listen, ending(cut), u, t, notice),
          !c.exact && listenButton(t.listenPrinted, ending(round.cut), u, t, notice)),
        h("p", { class: "small voice" }, t.synthetic), notice),
      cut < last && h("div", { class: "strip bottom" }, piece(cut + 1, last + 1)),
    ];
  }
  show(lang, u, `${round.title}: The Cut`, bar(lang, rerender), h("main", {}, head, body),
    h("footer", {}, h("p", {}, h("a", { href: round.url }, "Wikisource"), eng ? `. ${t.translated}` : "")));
}

/* ---------- result ---------- */
function end(lang) {
  const rounds = ROUNDS[lang], cuts = state.cuts[lang], u = ui(lang), t = STRINGS[u];
  const missing = rounds.findIndex((_, i) => cuts[i] == null);
  if (missing >= 0) { location.replace(`#/${lang}/${missing + 1}`); return; }
  const friend = state.friend[lang];
  const link = `${location.origin}${location.pathname}#/${lang}/1/${encodeCuts(cuts)}`;
  const notice = h("p", { class: "error", hidden: true, role: "status" });
  const fallback = (msg) => { notice.hidden = false; notice.replaceChildren(msg, h("input", { type: "text", readonly: true, value: link, "aria-label": t.challenge })); notice.querySelector("input").select(); };
  show(lang, u, "The Cut", bar(lang, () => end(lang)), h("main", {},
    h("h1", {}, t.result(tally(cuts, rounds), rounds.length)),
    friend && h("p", { class: "lead" }, t.friendResult(tally(friend, rounds), rounds.length)),
    h("p", { class: "lead" }, t.resultNote),
    h("p", { style: "max-width:36rem;margin-bottom:1.5rem" }, t.finding),
    h("div", { class: "row" },
      h("a", { class: "btn", href: `#/${lang}/write` }, t.toWrite),
      h("button", { class: "btn quiet", type: "button", onclick: (e) => copy(link, e.currentTarget, t, fallback) }, t.challenge)),
    notice,
    h("p", { style: "margin-top:.9rem" }, t.challengeNote),
    h("p", {}, h("a", { href: "#/" }, t.again))));
}

/* ---------- the three agents ---------- */
let crewHost = ""; // empty means the agents are off
const crewReady = fetch("api/agents").then((r) => (r.ok ? r.json() : {})).then((r) => { crewHost = r.host || ""; }).catch(() => {});

function crewBlock(event, t, lang) {
  const c = t.crew, field = (label, value, l) => [h("dt", {}, label), h("dd", { lang: l }, value)];
  const block = (title, job, ...rows) => h("section", { class: "agent" }, h("h3", {}, title), h("p", { class: "small" }, `${job} ${c.madeBy(event.model)}`), rows);
  const listener = () => h("dl", {}, field(event.leftOpen ? c.wants : c.nothing, event.waitingFor), field(c.because, event.quote, lang));
  if (event.agent === "listener") return block(c.listener, c.listenerJob, listener());
  if (event.agent === "checker") return block(c.checker, c.checkerJob, h("p", { class: "finding" }, `${c.match[event.match]} ${c.answered[event.answered]}`), event.answerQuote && h("p", { lang }, h("q", {}, event.answerQuote)));
  if (event.agent === "relisten") return block(c.relisten(event.cut + 1), c.relistenJob, listener());
  if (event.agent === "scout") return block(c.scout, c.scoutJob, h("dl", {}, field(c.story, event.story, "en"), field(c.ending, event.ending, "en"), field(c.ask, event.askWriter, "en"), field(c.rights, event.rights, "en")));
  if (event.agent === "error") return h("p", { class: "error" }, event.busy ? c.busy : c.failed);
  return null;
}
function crewSection(own, lang, u, t) {
  const c = t.crew, results = h("div", {}, (own.crew || []).map((e) => crewBlock(e, t, lang)));
  const caveat = h("p", { class: "small", hidden: !own.crew?.length }, c.caveat);
  const button = h("button", { class: "btn", type: "button" }, own.crew?.length ? c.again : c.run);
  button.addEventListener("click", async () => {
    if (button.disabled) return;
    button.disabled = true; button.textContent = c.running; say(c.running);
    const events = (own.crew = []); results.replaceChildren();
    const add = (e) => { if (e.agent === "done") return; events.push(e); const el = crewBlock(e, t, lang); if (el) { results.append(el); say(el.textContent); } };
    try {
      const r = await fetch("api/agents", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lang, ui: u, beats: own.beats, cut: own.cut, question: own.question, rights: own.rights }) });
      if (!r.ok) throw Object.assign(new Error("agents"), { busy: r.status === 429 });
      const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
      let rest = "", ended = false;
      for (let part; !(part = await reader.read()).done; ) {
        const lines = (rest + part.value).split("\n"); rest = lines.pop();
        for (const line of lines) if (line) { const e = JSON.parse(line); ended ||= e.agent === "done" || e.agent === "error"; add(e); }
      }
      if (!ended) add({ agent: "error" });
    } catch (error) { add({ agent: "error", busy: error.busy }); }
    caveat.hidden = false; button.disabled = false; button.textContent = c.again;
  });
  return h("section", { class: "block" }, h("h2", {}, c.title), h("p", { style: "margin-top:.75rem" }, c.lead), h("p", { class: "small" }, c.consent(crewHost)), button, results, caveat);
}

/* ---------- your own scene ---------- */
function write(lang) {
  const u = ui(lang), t = STRINGS[u];
  const own = (state.own ??= { text: "", beats: null, cut: null, question: "", rights: "", done: false });
  const again = (focus) => { write(lang); if (focus) focusHeading(); };
  const nodes = [bar(lang, () => write(lang))];
  const title = h("h1", {}, own.done ? t.auditionTitle : t.writeTitle);
  const languages = h("p", {}, LANGS.map((l, i) => [i ? " " : "", l === lang ? h("b", { lang: l }, NAMES[l]) : h("a", { href: `#/${l}/write`, lang: l }, NAMES[l])]));

  if (!own.beats) {
    const error = h("p", { class: "error", hidden: true, role: "alert" });
    const area = h("textarea", { id: "scene", "aria-describedby": "scene-hint", lang });
    area.value = own.text;
    area.addEventListener("input", () => (own.text = area.value));
    const split = () => {
      const words = countWords(area.value), beats = splitScene(area.value);
      const problem = words < 80 ? t.tooShort(words) : beats.length < 3 ? t.tooFew : "";
      if (problem) { error.textContent = problem; error.hidden = false; area.focus(); return; }
      Object.assign(own, { text: area.value, beats, cut: null, done: false });
      again(true); window.scrollTo(0, 0);
    };
    nodes.push(h("main", {}, title, h("p", { class: "lead" }, t.writeLead), languages,
      h("label", { for: "scene" }, t.paste), area, h("p", { id: "scene-hint", class: "small" }, t.pasteHint), error,
      h("div", { class: "row" }, h("button", { class: "btn", type: "button", onclick: split }, t.split),
        h("button", { class: "btn quiet", type: "button", onclick: () => { area.value = own.text = SAMPLES[lang]; error.hidden = true; } }, t.sample))));
  } else if (own.cut == null) {
    nodes.push(h("main", {}, title, h("p", { class: "lead" }, t.task),
      h("div", { class: "strip" }, own.beats.map((b, i) => [h("p", { lang }, b),
        h("button", { class: "cutline", type: "button", "aria-label": `${t.cut}: ${b.slice(-60)}`, onclick: () => { own.cut = i; again(); app.querySelector(".gap").scrollIntoView({ block: "center" }); } }, h("span", {}, t.cut))])),
      h("p", { style: "margin-top:1.25rem" }, h("button", { class: "plain", type: "button", onclick: () => { own.beats = null; again(true); } }, t.edit))));
  } else {
    const notice = h("p", { class: "error", hidden: true, role: "status" });
    const ending = own.beats.slice(Math.max(0, own.cut - 1), own.cut + 1);
    const sheet = h("div", { class: "strip top" }, ending.map((b, i) => [h("p", { lang }, b), i < ending.length - 1 && h("div", { class: "nocut" })]));
    const gap = h("section", { class: "gap" }, h("p", { class: "display", lang }, CONTINUED[lang]),
      h("div", { class: "row", style: "margin-top:1rem" }, listenButton(t.listen, ending, lang, t, notice, { quiet: false, mine: true }),
        h("button", { class: "btn quiet", type: "button", onclick: () => { own.cut = null; own.done = false; again(true); } }, t.recut)), h("p", { class: "small voice" }, t.synthetic), notice);
    const d = describeScene(own.beats, own.cut);
    const facts = h("ul", { class: "facts" }, [`${t.length(d.minutes.toLocaleString(u, { minimumFractionDigits: 1, maximumFractionDigits: 1 }), d.words)} ${t.lengthNote}`, t.kinds[d.kind], t.held(d.heldBack)].map((x) => h("li", {}, x)));
    if (!own.done) {
      const qErr = h("p", { class: "error", hidden: true, role: "alert" }), rErr = h("p", { class: "error", hidden: true, role: "alert" });
      const q = h("input", { type: "text", id: "question", maxlength: 200, lang });
      q.value = own.question; q.addEventListener("input", () => (own.question = q.value));
      const make = async () => {
        qErr.hidden = !!own.question.trim(); rErr.hidden = !!own.rights;
        qErr.textContent = t.questionMissing; rErr.textContent = t.rightsMissing;
        if (!own.question.trim()) return q.focus();
        if (!own.rights) return app.querySelector("input[type=radio]").focus();
        own.done = true; own.crew = null; await crewReady; again(true); window.scrollTo(0, 0);
      };
      nodes.push(h("main", {}, title, h("div", { style: "height:1.25rem" }), sheet, gap, facts,
        h("label", { for: "question" }, t.question), q, qErr,
        h("fieldset", {}, h("legend", {}, t.rights), Object.entries(t.rightsOptions).map(([k, label]) => {
          const r = h("input", { type: "radio", name: "rights", value: k, onchange: () => { own.rights = k; rErr.hidden = true; } }); r.checked = own.rights === k;
          return h("label", {}, r, label); }), rErr),
        h("button", { class: "btn", type: "button", onclick: make }, t.make)));
    } else {
      const text = auditionText({ lang: NAMES[lang], beats: own.beats, cut: own.cut, question: own.question, rights: STRINGS.en.rightsOptions[own.rights] });
      const box = h("textarea", { class: "copybox", readonly: true, "aria-label": t.auditionTitle }); box.value = text;
      nodes.push(h("main", {}, title, h("p", { class: "lead" }, own.question.trim()), sheet, gap, facts, box,
        h("div", { class: "row" }, h("button", { class: "btn", type: "button", onclick: (e) => copy(text, e.currentTarget, t, (m) => { notice.textContent = m; notice.hidden = false; box.select(); }) }, t.copy),
          h("button", { class: "btn quiet", type: "button", onclick: () => { state.own = null; again(true); window.scrollTo(0, 0); } }, t.edit)),
        h("p", { style: "margin-top:1.25rem;max-width:36rem" }, t.prototype),
        crewHost && crewSection(own, lang, u, t)));
    }
  }
  show(lang, u, `${t.writeTitle}: The Cut`, ...nodes, foot());
}

/* ---------- routes ---------- */
function route() {
  const [, lang, step, cuts] = location.hash.split("/");
  if (!lang) home();
  else if (!LANGS.includes(lang)) return notFound();
  else {
    if (cuts) { const c = decodeCuts(cuts, ROUNDS[lang]); if (c) { state.friend[lang] = c; state.cuts[lang] = []; } }
    if (step === "end") end(lang);
    else if (step === "write") write(lang);
    else if (/^[123]$/.test(step || "1")) scene(lang, Number(step || 1));
    else return notFound();
  }
  window.scrollTo(0, 0);
  focusHeading();
}
function notFound() {
  show("de", "en", "The Cut", bar(null), h("main", {}, h("h1", {}, STRINGS.en.missing), h("p", { class: "lead" }, h("a", { href: "#/" }, STRINGS.en.backHome))));
}
addEventListener("hashchange", route);
route();
