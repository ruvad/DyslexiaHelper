// Dyslexia Helper: the reading-speed test's maths (pure functions, tested).
// The test page (test/speed-test.html) shows the passages and keeps time;
// everything that counts or compares lives here.

/** The four looks the test compares. */
const LOOKS = Object.freeze({
  plain: "The page's own look",
  yours: "Your easy-read",
  wider: "Wider spacing",
  font: "Another font"
});

/** Above this many words per minute it's skimming, not reading. */
const SKIM_WPM = 600;

/** Counts words: letters or digits, with ' or - inside ("o'clock", "well-known"). */
function countWords(text) {
  const words = String(text).match(/[A-Za-z0-9À-ɏЀ-ӿ]+(?:['’-][A-Za-z0-9À-ɏЀ-ӿ]+)*/g);
  return words ? words.length : 0;
}

/** Words per minute, rounded. 0 when the time makes no sense. */
function wordsPerMinute(words, ms) {
  if (!(ms > 0) || !(words > 0)) return 0;
  return Math.round(words / (ms / 60000));
}

/** Fisher–Yates shuffle. `random` can be replaced in tests to get a fixed order. */
function shuffled(items, random = Math.random) {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** The font the "Another font" look uses: OpenDyslexic, unless that's already yours. */
function otherFont(settings) {
  const s = normalizeSettings(settings);
  return s.fontOn && s.font === "opendyslexic" ? "verdana" : "opendyslexic";
}

/**
 * The settings each look shows the passage with, built from the reader's own.
 * "plain" returns null: no easy-read at all, like a normal web page.
 */
function lookSettings(look, settings) {
  const s = normalizeSettings({ ...settings, on: true });
  if (look === "plain") return null;
  if (look === "wider") {
    return { ...s, spaced: true, spacing: "wider", bigText: true, size: Math.min(SIZE_MAX, s.size + SIZE_STEP) };
  }
  if (look === "font") return { ...s, fontOn: true, font: otherFont(s) };
  return s;
}

/**
 * Turns the rounds into one result per look and an honest verdict.
 *   rounds: [{ look, wpm, correct }]
 * Only rounds with a right answer and a believable speed count.
 * verdict:
 *   "none"      no round counts (all answers wrong or all skimmed)
 *   "single"    only one look has a counted round
 *   "one-round" a look has only one counted round: a first impression
 *   "clear"     the best look's SLOWEST round beat the runner-up's FASTEST
 *   "too-close" the ranges overlap: the difference may be chance
 */
function summarize(rounds) {
  const byLook = new Map();
  for (const r of rounds) {
    if (!byLook.has(r.look)) byLook.set(r.look, []);
    byLook.get(r.look).push(r);
  }
  const looks = [];
  for (const [look, list] of byLook) {
    const values = list.filter((r) => r.correct && r.wpm > 0 && r.wpm < SKIM_WPM).map((r) => r.wpm);
    const mean = values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : 0;
    looks.push({
      look,
      rounds: list.length,
      counted: values.length,
      mean,
      low: values.length ? Math.min(...values) : 0,
      high: values.length ? Math.max(...values) : 0
    });
  }
  looks.sort((a, b) => b.mean - a.mean || a.look.localeCompare(b.look));

  const valid = looks.filter((l) => l.counted > 0);
  if (!valid.length) return { looks, best: null, verdict: "none" };
  const [best, second] = valid;
  if (!second) return { looks, best: best.look, verdict: "single" };
  if (best.counted < 2 || second.counted < 2) return { looks, best: best.look, verdict: "one-round" };
  return { looks, best: best.look, verdict: best.low > second.high ? "clear" : "too-close" };
}
