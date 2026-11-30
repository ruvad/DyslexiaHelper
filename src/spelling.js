// Dyslexia Helper: the spelling helper's brain (pure functions, tested).
//
// Ordinary spell checkers look for words with similar LETTERS. Many dyslexic
// misspellings have different letters but the same SOUND ("becos", "fone",
// "enuf"), so this helper scores every word in the list three ways:
//   1. a letter distance tuned for dyslexia (editCost),
//   2. a bonus if the two words make the same sound code (soundKeys),
//   3. a small bonus for common words (the list's level: 10 = most common).
// Lower score = better suggestion.

/** Reads data/words.txt: "@10" starts a level; the other lines hold words
 *  (one per line in the real list, several per line in the tests). */
function parseWordList(text) {
  const entries = [];
  let level = 40;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    if (line.startsWith("@")) { level = Number(line.slice(1)) || 40; continue; }
    for (const word of line.split(/\s+/)) entries.push({ word, level });
  }
  return entries;
}

/** Exactly one vowel letter. Careful: "aeiou".includes("") is true, because every
 *  string contains the empty string, so a plain includes() calls "nothing" a vowel. */
const isVowel = (ch) => typeof ch === "string" && ch.length === 1 && "aeiou".includes(ch);

/**
 * The sound codes of a word, e.g. "phone" -> ["FN"], "enough" -> ["AN", "ANF"].
 * Letters that can sound two ways (gh, ch, g before e/i/y, -ed) give two codes,
 * so the dictionary word is found whichever way it was heard.
 * Codes: A = a starting vowel, X = "sh"/"ch" sound, 0 = "th", J = "j" sound.
 */
function soundKeys(word) {
  let w = String(word).toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return [""];
  w = w.replace(/^(kn|gn|pn)/, "n").replace(/^wr/, "r").replace(/^ps/, "s")
       .replace(/^rh/, "r").replace(/^wh/, "w").replace(/^x/, "s");

  const parts = [];            // each part: a list of possible codes ("" = silent)
  let vowelSince = false;      // a vowel was skipped since the last code
  const push = (...options) => { parts.push({ options, vowelBefore: vowelSince }); vowelSince = false; };

  for (let i = 0; i < w.length; i++) {
    const c = w[i];
    const next = w[i + 1] || "";
    const rest = w.slice(i);
    const soft = next !== "" && "eiy".includes(next);

    // "-ed" after a consonant can sound like t (walked). It must be checked
    // before the vowel rule below, or the "e" would be swallowed as a vowel.
    if (rest === "ed" && i > 1 && !isVowel(w[i - 1])) { push("D", "T"); break; }

    if (isVowel(c)) {
      if (i === 0) push("A"); else vowelSince = true;
      continue;
    }
    if (rest.startsWith("ould")) { vowelSince = true; push("D"); i += 3; continue; }   // the l in would is silent
    if (rest.startsWith("tch")) { push("X"); i += 2; continue; }
    if (rest.startsWith("sch")) { push("S"); push("K"); i += 2; continue; }
    if (/^(tion|sion|cian)/.test(rest)) { push("X"); vowelSince = true; push("N"); i += 3; continue; }
    if (rest.startsWith("dge")) { push("J"); i += 1; continue; }
    if (rest.startsWith("dg")) { push("J"); i += 1; continue; }
    if (rest.startsWith("ph")) { push("F"); i += 1; continue; }
    if (rest.startsWith("sh")) { push("X"); i += 1; continue; }
    if (rest.startsWith("th")) { push("0"); i += 1; continue; }
    if (rest.startsWith("ch")) { push("X", "K"); i += 1; continue; }
    if (rest.startsWith("gh")) {
      if (i === 0) push("G"); else push("", "F");     // night (silent) or enough (f)
      i += 1; continue;
    }
    if (rest === "gn") { push("N"); i += 1; continue; }          // sign
    if (rest === "mb") { push("M"); i += 1; continue; }          // lamb
    if (rest.startsWith("ck")) { push("K"); i += 1; continue; }
    if (rest.startsWith("qu")) { push("K"); push("W"); i += 1; continue; }

    switch (c) {
      case "c": push(soft ? "S" : "K"); break;
      case "g": push(soft ? ["J", "G"] : "G"); break;
      case "q": push("K"); break;
      case "x": push("K"); push("S"); break;
      case "z": push("S"); break;
      case "w": if (isVowel(next)) push("W"); else vowelSince = true; break;
      case "y": if (isVowel(next)) push("Y"); else vowelSince = true; break;
      case "h": if (i === 0 && isVowel(next)) push("H"); break;
      default: push(c.toUpperCase());
    }
  }

  // Turn the parts into whole codes (at most 8). A letter doubled in the
  // spelling ("ff", "ll") gives one code; the same code twice with a vowel
  // between ("people" = P-P-L) stays twice.
  let keys = [{ text: "", last: "" }];
  for (const part of parts) {
    const options = part.options.flat();
    const grown = [];
    for (const k of keys) {
      for (const code of options) {
        if (code === "") { grown.push(k); continue; }
        if (code === k.last && !part.vowelBefore) { grown.push(k); continue; }
        grown.push({ text: k.text + code, last: code });
      }
    }
    keys = grown.slice(0, 8);
  }
  return [...new Set(keys.map((k) => k.text))];
}

/** Letter pairs dyslexic readers often swap: mirror images and look-alikes. */
const MIRROR = new Set(["bd", "db", "pq", "qp", "bp", "pb", "dq", "qd", "mw", "wm", "nu", "un"]);
/** Letters that can make the same sound. */
const SOUND_ALIKE = new Set(["ck", "kc", "cs", "sc", "kq", "qk", "sz", "zs", "fv", "vf", "dt", "td", "gk", "kg", "gj", "jg"]);

function substituteCost(a, b) {
  if (a === b) return 0;
  if (isVowel(a) && isVowel(b)) return 0.5;
  if (MIRROR.has(a + b)) return 0.5;
  if (SOUND_ALIKE.has(a + b)) return 0.6;
  if ((a === "y" && isVowel(b)) || (b === "y" && isVowel(a))) return 0.5;
  return 1;
}

/**
 * Adding or dropping a letter. Cheap for the letters people who spell by
 * sound tend to leave out:
 *  - a doubled letter ("begining" / "beginning"): 0.4
 *  - a silent e at the end ("becaus" / "because"): 0.25
 *  - a vowel beside another vowel, i.e. a vowel team ("becos" / "because"): 0.3
 *  - a letter repeated just before ("probly" / "probably"): 0.5
 *  - any other vowel or often-silent h, w, y: 0.6
 */
function indelCost(ch, neighbour, before2, atEnd) {
  if (ch === neighbour) return 0.4;
  if (ch === "e" && atEnd) return 0.25;
  if (isVowel(ch) && isVowel(neighbour)) return 0.3;
  if (ch === before2) return 0.5;
  if (isVowel(ch) || "yhw".includes(ch)) return 0.6;
  return 1;
}

/** Swapping two neighbouring letters ("teh", "form"/"from"): letter-order
 *  reversals are typical in dyslexia, so it's cheaper than one wrong letter. */
const SWAP_COST = 0.35;

/**
 * How far apart two words are, in "mistakes": a weighted Damerau-Levenshtein
 * distance (the optimal-string-alignment version). Swapping two neighbours
 * costs 0.35, mirror letters (b/d, p/q) 0.5, vowel mix-ups 0.5, dropping a
 * sound-less letter less than 1. Stops early and returns Infinity once the
 * answer is sure to be above `limit`.
 */
function editCost(a, b, limit = Infinity) {
  a = a.toLowerCase();
  b = b.toLowerCase();
  const n = a.length, m = b.length;
  if (Math.abs(n - m) * 0.25 > limit) return Infinity;
  // Cost of the letter at position k of word s being added or left out.
  const ins = (s, k) => indelCost(s[k], s[k - 1], s[k - 2], k === s.length - 1);
  let prev2 = null;
  let prev = new Array(m + 1);
  prev[0] = 0;
  for (let j = 1; j <= m; j++) prev[j] = prev[j - 1] + ins(b, j - 1);
  for (let i = 1; i <= n; i++) {
    const cur = new Array(m + 1);
    cur[0] = prev[0] + ins(a, i - 1);
    let rowMin = cur[0];
    for (let j = 1; j <= m; j++) {
      let best = Math.min(
        prev[j] + ins(a, i - 1),
        cur[j - 1] + ins(b, j - 1),
        prev[j - 1] + substituteCost(a[i - 1], b[j - 1])
      );
      if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] && a[i - 1] !== b[j - 1]) {
        best = Math.min(best, prev2[j - 2] + SWAP_COST);
      }
      cur[j] = best;
      if (best < rowMin) rowMin = best;
    }
    if (rowMin > limit) return Infinity;
    prev2 = prev;
    prev = cur;
  }
  return prev[m];
}

/**
 * The word spelled "the way it sounds", so spellings of one sound compare
 * equal: phone -> fone, night -> nite, which -> wikh, school -> skol.
 * Both the typed word and the dictionary word go through it.
 */
function spellNormal(word) {
  return String(word).toLowerCase().replace(/[^a-z]/g, "")
    .replace(/^(kn|gn|pn)/, "n").replace(/^wr/, "r").replace(/^ps/, "s").replace(/^rh/, "r")
    .replace(/ould/g, "ud").replace(/eigh/g, "ay").replace(/sten$/, "sen")   // would, neighbour, listen
    .replace(/ight/g, "ite").replace(/igh$/, "i")
    .replace(/ph/g, "f").replace(/wh/g, "w").replace(/sch/g, "sk").replace(/ck/g, "k")
    .replace(/tion|sion|cian/g, "shun")
    .replace(/c(?=[eiy])/g, "s").replace(/c/g, "k").replace(/qu/g, "kw").replace(/x/g, "ks")
    .replace(/gh(?=t|$)/g, "").replace(/mb$/, "m")
    .replace(/([^aeiou])\1+/g, "$1");   // doubled consonants sound single; doubled vowels don't (woos / wos)
}

/**
 * Roughly how many syllables a word has: groups of vowels, minus a silent
 * final e ("make" = 1), but not in "-le" endings ("table" = 2).
 */
function syllables(word) {
  const w = String(word).toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 0;
  let groups = (w.match(/[aeiouy]+/g) || []).length;
  if (w.endsWith("e") && !/[^aeiouy]le$/.test(w) && groups > 1) groups -= 1;
  return Math.max(1, groups);
}

/** Builds the lookup once: every word with its sound codes. */
function buildSpellIndex(entries) {
  const words = [];
  const byLower = new Map();
  for (const { word, level } of entries) {
    const lower = word.toLowerCase().replace(/'/g, "");
    const item = { word, lower, level, keys: soundKeys(word), normal: spellNormal(word), syllables: syllables(word) };
    words.push(item);
    if (!byLower.has(lower)) byLower.set(lower, []);
    byLower.get(lower).push(item);
  }
  return { words, byLower };
}

const LEVEL_BONUS = { 10: 0.8, 20: 0.4, 35: 0.15, 40: 0 };

/**
 * 2 = the words share a sound code, 1 = two codes differ by one letter, 0 = neither.
 * Look for an exact match in ALL pairs before settling for "near": returning
 * at the first near pair once hid enough's exact code (AN came before ANF).
 */
function keysNear(a, b) {
  for (const x of a) for (const y of b) if (x === y) return 2;
  for (const x of a) for (const y of b) {
    if (Math.abs(x.length - y.length) <= 1 && editCost(x, y, 1) <= 1) return 1;
  }
  return 0;
}

/**
 * Suggestions for what someone typed, best first:
 * { isWord, words: [{ word, level, score, sameSound }] }.
 * When the input is already a word, the list shows words that SOUND the same
 * (their / there / they're), which is a mix-up spell checkers never catch.
 */
function suggest(index, typed, limit = 6) {
  const withApostrophe = String(typed || "").trim().toLowerCase().replace(/[^a-z']/g, "");
  const query = withApostrophe.replace(/'/g, "");
  if (!query) return { isWord: false, words: [] };
  const isWord = (index.byLower.get(query) || []).some((item) => item.word.toLowerCase() === withApostrophe);
  const qKeys = soundKeys(query);
  const qNormal = spellNormal(query);
  const qSyllables = syllables(query);
  const maxCost = Math.max(2, Math.ceil(query.length * 0.6));
  const scored = [];

  for (const item of index.words) {
    if (item.word.toLowerCase() === withApostrophe) continue;     // exactly what was typed
    if (item.lower === query) {                                     // only the apostrophe is missing: cant -> can't
      scored.push({ word: item.word, level: item.level, score: -3, sameSound: true });
      continue;
    }
    const firstMatches = item.lower[0] === query[0] || substituteCost(item.lower[0], query[0]) < 1
      || item.normal[0] === qNormal[0];
    const near = keysNear(qKeys, item.keys);
    if (!near && !firstMatches) continue;                 // a different start and a different sound: skip
    const limit = maxCost + (near ? 1.5 : 0);
    const cost = Math.min(editCost(query, item.lower, limit), editCost(qNormal, item.normal, limit) + 0.2);
    if (cost === Infinity) continue;
    // For a real word, only show words that sound the same (their / there) or
    // differ by one mirror letter or swap (bog / dog, form / from).
    if (isWord && near < 2 && cost > 0.5) continue;
    const spelledAlike = qNormal === item.normal ? 0.5 : 0;  // "fone" and "phone" both become "fone"
    // People who spell by sound drop syllables more often than they add them,
    // so a word with FEWER syllables than what was typed is less likely ("becos" isn't "box").
    // For a real word, any difference counts: a sound-alike has the same rhythm.
    const syllableGap = isWord ? Math.abs(qSyllables - item.syllables) : Math.max(0, qSyllables - item.syllables);
    const score = cost - spelledAlike + syllableGap * 0.5
      - (near === 2 ? 1 : near === 1 ? 0.4 : 0) - (LEVEL_BONUS[item.level] ?? 0);
    scored.push({ word: item.word, level: item.level, score: Math.round(score * 100) / 100, sameSound: near === 2 });
  }
  scored.sort((x, y) => x.score - y.score || x.word.length - y.word.length || x.word.localeCompare(y.word));

  const seen = new Set();
  const words = [];
  for (const s of scored) {
    const key = s.word.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    words.push(s);
    if (words.length === limit) break;
  }
  return { isWord, words };
}

/** The first word of a selection, e.g. "  becos, " -> "becos". */
function firstWord(text) {
  const m = String(text || "").match(/[A-Za-z']+/);
  return m ? m[0].replace(/^'+|'+$/g, "") : "";
}

/** Gives a suggestion the same capitals as what was typed ("Becos" -> "Because"). */
function matchCase(typed, word) {
  if (typed.length > 1 && typed === typed.toUpperCase()) return word.toUpperCase();
  if (typed[0] && typed[0] === typed[0].toUpperCase() && typed[0] !== typed[0].toLowerCase()) {
    return word[0].toUpperCase() + word.slice(1);
  }
  return word;
}
