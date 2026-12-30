// Pure logic for The Cut. No DOM here, so node can test it directly.

export const LANGS = ["de", "fr", "es"];
export const WORDS_PER_MINUTE = 150; // reading pace we assume for audio; a design choice, shown in the UI

export const countWords = (text) => (text.trim().match(/\S+/g) || []).length;

/** How a player's cut compares with the printed one, measured in paragraphs. */
export function compareCut(player, printed) {
  const distance = player - printed;
  return { distance, exact: distance === 0, near: Math.abs(distance) === 1 };
}

export function tally(cuts, rounds) {
  return rounds.reduce((n, r, i) => n + (cuts[i] === r.cut ? 1 : 0), 0);
}

/** Challenge links carry only paragraph numbers, never text or names. */
export const encodeCuts = (cuts) => cuts.join("-");
export function decodeCuts(value, rounds) {
  if (!/^\d{1,2}(-\d{1,2})*$/.test(value || "")) return null;
  const cuts = value.split("-").map(Number);
  const valid = cuts.length === rounds.length && cuts.every((c, i) => c >= 0 && c < rounds[i].beats.length);
  return valid ? cuts : null;
}

const ABBREVIATION = /(?:^|[\s(«„“"])(?:\p{L}|Dr|Hr|Fr|Frl|Sr|Sra|Srta|Mme|Mlle|MM|Mr|Mrs|St|Nr|bzw|usw|etc|vgl|ca|Ud|Uds)\.$/u;

export function splitSentences(text) {
  const out = [];
  let start = 0;
  const end = /[.!?…]+["»”“’')\]]*\s+/gu;
  for (let m; (m = end.exec(text)); ) {
    const piece = text.slice(start, m.index + m[0].length).trim();
    if (ABBREVIATION.test(piece)) continue;
    out.push(piece);
    start = m.index + m[0].length;
  }
  const rest = text.slice(start).trim();
  if (rest) out.push(rest);
  return out;
}

/** Split a pasted scene where a listener could be left waiting. Never loses a word. */
export function splitScene(text) {
  const clean = text.replace(/\r\n?/g, "\n").trim();
  if (!clean) return [];
  let parts = clean.split(/\n\s*\n+/);
  if (parts.length < 4) parts = clean.split(/\n+/);
  if (parts.length < 4) {
    parts = parts.flatMap((p) => {
      const sentences = splitSentences(p);
      const grouped = [];
      for (const s of sentences) {
        const last = grouped[grouped.length - 1];
        if (last && countWords(last) + countWords(s) <= 35) grouped[grouped.length - 1] = `${last} ${s}`;
        else grouped.push(s);
      }
      return grouped;
    });
  }
  return parts.map((p) => p.replace(/\s+/g, " ").trim()).filter(Boolean);
}

/** What the last line does. Describes the ending; does not grade it. */
export function endingKind(text) {
  const t = text.trim();
  const bare = t.replace(/["»”“’')\]\s]+$/u, "");
  if (/\?$/.test(bare)) return "question";
  if (/!$/.test(bare)) return "exclamation";
  // "Who are you?" she asked. The spoken line still decides how it ends.
  const tag = t.match(/([?!])[“"»”]\s+[^„“"«»?!]{1,70}[.:]$/u);
  if (tag) return tag[1] === "?" ? "question" : "exclamation";
  if (/(…|\.\.\.|—|–|-)$/.test(bare)) return "brokenOff";
  if (/["»”“]$/u.test(t) || /^[—–-]\s?\S/u.test(t)) return "speech";
  return "statement";
}

export function describeScene(beats, cut) {
  const words = countWords(beats.slice(0, cut + 1).join(" "));
  return { words, minutes: words / WORDS_PER_MINUTE, kind: endingKind(beats[cut]), heldBack: beats.length - cut - 1 };
}

export function auditionText({ lang, beats, cut, question, rights }) {
  const d = describeScene(beats, cut);
  return [
    `Language: ${lang}`,
    `Length to the cut: ${d.words} words, about ${d.minutes.toFixed(1)} minutes read aloud`,
    `Who holds the audio rights: ${rights}`,
    `What the listener is waiting to find out: ${question.trim()}`,
    "",
    "Ending:",
    beats.slice(Math.max(0, cut - 1), cut + 1).join("\n\n"),
    "",
    "Held back:",
    beats[cut + 1] || "(nothing after the cut)",
  ].join("\n");
}
