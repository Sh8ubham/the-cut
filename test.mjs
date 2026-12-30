import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ROUNDS } from "./site/rounds.js";
import { STRINGS } from "./site/strings.js";
import { SAMPLES } from "./site/samples.js";
import * as c from "./site/core.js";

test("every scene has a printed break that can be chosen", () => {
  for (const lang of c.LANGS) {
    assert.equal(ROUNDS[lang].length, 3);
    for (const r of ROUNDS[lang]) {
      assert.ok(r.cut >= 0 && r.cut < r.beats.length, r.id);
      assert.ok(!r.beats[r.cut].open, `${r.id}: the printed break must be offered`);
      assert.ok(r.beats.filter((b) => !b.open).length >= 3, r.id);
      for (const b of r.beats) {
        assert.ok(b.o && b.e);
        assert.ok(!b.o.includes("untranscribed"));
        assert.equal(b.o.includes("[…]"), b.e.includes("[…]"), `${r.id}: omissions must be marked in both languages: ${b.o.slice(0, 60)}`);
      }
      for (const field of [r.context, r.note, r.when]) assert.ok(field.en && field[lang], r.id);
    }
  }
});
test("all four interfaces have the same strings", () => {
  const keys = (o) => Object.keys(o).filter((k) => k !== "langNames").sort();
  for (const l of c.LANGS) {
    assert.deepEqual(keys(STRINGS[l]), keys(STRINGS.en), l);
    assert.deepEqual(keys(STRINGS[l].kinds), keys(STRINGS.en.kinds));
    assert.deepEqual(keys(STRINGS[l].rightsOptions), keys(STRINGS.en.rightsOptions));
  }
});
test("cuts are compared in the right direction", () => {
  assert.deepEqual(c.compareCut(2, 5), { distance: -3, exact: false, near: false });
  assert.equal(c.compareCut(4, 4).exact, true);
  assert.equal(c.tally([4, 0, 3], ROUNDS.de), [4, 0, 3].filter((x, i) => x === ROUNDS.de[i].cut).length);
});
test("challenge links round-trip and reject bad input", () => {
  assert.deepEqual(c.decodeCuts(c.encodeCuts([1, 2, 3]), ROUNDS.de), [1, 2, 3]);
  for (const bad of ["", null, "1-2", "1-2-99", "a-b-c", "1-2-3-4", "<script>", "-1-2-3"]) assert.equal(c.decodeCuts(bad, ROUNDS.de), null);
});
test("splitting a scene never loses a word", () => {
  const squash = (s) => s.replace(/\s+/g, " ").trim();
  const oneBlock = squash(SAMPLES.de);
  for (const text of [...Object.values(SAMPLES), oneBlock, "Dr. Weber kam. Er blieb. Warum? Niemand wusste es."]) assert.equal(squash(c.splitScene(text).join(" ")), squash(text));
  assert.deepEqual(c.splitScene("   \n\n "), []);
  assert.equal(c.splitSentences("Dr. Weber kam. Er blieb.").length, 2);
});
test("samples can be cut in the tool", () => {
  for (const s of Object.values(SAMPLES)) { assert.ok(c.countWords(s) >= 80); assert.ok(c.splitScene(s).length >= 3); }
});
test("endings are described correctly", () => {
  assert.equal(c.endingKind("„Nun, und was hast Du beschlossen, lieber Vater?“ fragte sie hastig."), "question");
  assert.equal(c.endingKind("— ¡Asesinos! ¡Ladrones!"), "exclamation");
  assert.equal(c.endingKind("„Hier ist meine …“"), "brokenOff");
  assert.equal(c.endingKind("— Demain je serai tout à vous."), "speech");
  assert.equal(c.endingKind("Le pauvre abbé ne croyait pas dire si vrai."), "statement");
});
test("published figures match the measurement", () => {
  const r = JSON.parse(readFileSync("pipeline/results.json", "utf8"));
  const page = readFileSync("site/how.html", "utf8");
  const pct = (x) => `${(x * 100).toFixed(1)}%`;
  for (const k of Object.values(r.kinds)) assert.ok(page.includes(`<td class="n">${pct(k.at_cut)}</td><td class="n">${pct(k.elsewhere)}</td>`), JSON.stringify(k));
  assert.equal(r.kinds.question.count, 11); assert.equal(r.kinds.question.breaks, 317);
  assert.equal(r.kinds.question.novels_lower, 23); assert.equal(r.kinds.question.novels, 24);
  for (const l of ["en", ...c.LANGS]) for (const n of ["317", "24", "11"]) assert.ok(STRINGS[l].finding.includes(n));
});
