// Dyslexia Helper: the reading-speed test page.
// The maths (counting, words per minute, the verdict) is in src/speed.js and
// tested in tests/tests.html; this file only runs the rounds and shows them.

const $ = (id) => document.getElementById(id);
const STEPS = ["intro", "ready", "reading", "question", "results"];

let settings = normalizeSettings(undefined);
let plan = [];        // this round's 4 texts: [{ look, passage }]
let step = 0;         // which of the 4
let rounds = [];      // every finished text: [{ look, wpm, correct, ms, passage }]
let startedAt = 0;
const used = new Set();

function show(name) {
  for (const s of STEPS) $(s).hidden = s !== name;
  const focus = $(name).querySelector("[tabindex='-1']") || $(name).querySelector("button");
  if (focus) focus.focus();
}

/** 4 looks in a shuffled order, each with a text not read before. */
function makePlan() {
  const looks = shuffled(Object.keys(LOOKS));
  const fresh = shuffled(PASSAGES.filter((p) => !used.has(p.id)));
  plan = looks.map((look, i) => ({ look, passage: fresh[i] }));
  step = 0;
}

function showReady() {
  const second = rounds.length >= 4;
  $("round-label").textContent = `Text ${step + 1} of 4` + (second ? " · second round" : "");
  show("ready");
}

/** Gives the passage box the look for this text: the same CSS variables a web page gets. */
function applyLook(box, look) {
  for (const name of STYLE_VARS) box.style.removeProperty(name);
  const lookSettingsNow = lookSettings(look, settings);
  box.classList.toggle("plain", lookSettingsNow === null);
  if (!lookSettingsNow) return;
  const { vars } = easyReadStyle(lookSettingsNow);
  for (const [name, value] of Object.entries(vars)) box.style.setProperty(name, value);
}

function startReading() {
  const { look, passage } = plan[step];
  const box = $("passage");
  applyLook(box, look);
  const p = document.createElement("p");
  p.textContent = passage.text;
  box.replaceChildren(p);
  show("reading");
  startedAt = performance.now();
}

function finishReading() {
  const ms = performance.now() - startedAt;
  const { passage } = plan[step];
  plan[step].ms = ms;
  $("q-text").textContent = passage.question;
  const options = shuffled(passage.options.map((text, i) => ({ text, right: i === 0 })));
  $("q-options").replaceChildren(...options.map((option) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = option.text;
    b.addEventListener("click", () => answer(option.right));
    return b;
  }));
  show("question");
}

function answer(right) {
  const { look, passage, ms } = plan[step];
  rounds.push({ look, passage: passage.id, ms: Math.round(ms), correct: right, wpm: wordsPerMinute(countWords(passage.text), ms) });
  used.add(passage.id);
  step += 1;
  if (step < plan.length) showReady();
  else showResults();
}

const VERDICTS = {
  none: () => "No text counted: each had a wrong answer or was read faster than 600 words a minute. Try again at your normal pace.",
  single: (best) => `Only “${LOOKS[best]}” had a text that counted (the others had a wrong answer or were skimmed).`,
  "one-round": (best) => `First impression: you read fastest with “${LOOKS[best]}”. One text per look can be luck, so a second round makes it more certain.`,
  clear: (best, second) => `With “${LOOKS[best]}”, even your slowest text was faster than your fastest with “${LOOKS[second]}”. The difference is probably real.`,
  "too-close": (best, second) => `“${LOOKS[best]}” came out fastest, but your times overlap with “${LOOKS[second]}”, so it may be chance. Choose the look that feels most comfortable.`
};

async function showResults() {
  const result = summarize(rounds);
  const max = Math.max(1, ...result.looks.map((l) => l.mean));
  $("bars").replaceChildren(...result.looks.map((l) => {
    const row = document.createElement("div");
    row.className = "bar-row" + (l.look === result.best ? " best" : "");
    const label = document.createElement("span");
    label.className = "bar-label";
    label.textContent = LOOKS[l.look] + (l.look === result.best ? " ★" : "");
    const track = document.createElement("div");
    track.className = "bar-track";
    const fill = document.createElement("div");
    fill.className = "bar-fill";
    fill.style.width = (l.mean ? (100 * l.mean) / max : 0) + "%";
    const value = document.createElement("span");
    value.className = "bar-value";
    value.textContent = l.mean ? `${l.mean} words/min` : "didn't count";
    track.append(fill, value);
    row.append(label, track);
    if (l.counted < l.rounds) {
      const note = document.createElement("span");
      note.className = "bar-note";
      note.textContent = `${l.rounds - l.counted} of ${l.rounds} didn't count (wrong answer or skimmed)`;
      row.append(note);
    } else if (l.counted > 1) {
      const note = document.createElement("span");
      note.className = "bar-note";
      note.textContent = `from ${l.low} to ${l.high} words/min`;
      row.append(note);
    }
    return row;
  }));
  const second = result.looks.filter((l) => l.counted > 0)[1];
  $("verdict").textContent = VERDICTS[result.verdict](result.best, second && second.look);
  $("use-best").disabled = !result.best;
  $("again").hidden = used.size >= PASSAGES.length;
  $("saved").textContent = "";
  show("results");

  const best = result.looks.find((l) => l.look === result.best);
  try {
    const last = { date: Date.now(), best: result.best, bestWpm: best ? best.mean : 0, verdict: result.verdict, rounds };
    // The history (the settings page shows it as a trend): only date, look and speed, the newest 20.
    const { speedHistory = [] } = await chrome.storage.local.get("speedHistory");
    const history = last.bestWpm ? [...speedHistory, { date: last.date, best: last.best, bestWpm: last.bestWpm }].slice(-20) : speedHistory;
    await chrome.storage.local.set({ speedTest: last, speedHistory: history });
  } catch {
    // Not saved: the results are still on screen.
  }
}

async function useBest() {
  const best = summarize(rounds).best;
  if (!best) return;
  if (best === "plain") {
    $("saved").textContent = "Your fastest was the page's own look, so nothing changes. Comfort counts too: keep what feels best.";
    return;
  }
  const next = normalizeSettings(lookSettings(best, settings));
  await chrome.storage.sync.set({ [SETTINGS_KEY]: next });
  settings = next;
  $("saved").textContent = `Saved: your pages now use “${LOOKS[best]}”.`;
}

async function start() {
  try {
    settings = normalizeSettings((await chrome.storage.sync.get(SETTINGS_KEY))[SETTINGS_KEY]);
  } catch {
    // Opened outside the extension: the default settings are fine.
  }
  $("begin").addEventListener("click", () => { makePlan(); showReady(); });
  $("go").addEventListener("click", startReading);
  $("done").addEventListener("click", finishReading);
  $("use-best").addEventListener("click", useBest);
  $("again").addEventListener("click", () => { makePlan(); showReady(); });
}

start();
