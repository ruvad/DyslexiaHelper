// Dyslexia Helper popup: three tools in tabs.
//  - Reading: the mode, easy-read, read-aloud (with a voice per language), the ruler.
//    Saving is enough: content.js in every open page listens for changes in
//    chrome.storage and updates itself at once (see content.js, part 2).
//  - Spelling: type a word the way it sounds; the background script suggests.
//  - Speed test: opens test/speed-test.html in a tab.

let settings = { ...DEFAULT_SETTINGS };

const $ = (id) => document.getElementById(id);
const all = (selector) => document.querySelectorAll(selector);

async function start() {
  const saved = await chrome.storage.sync.get(SETTINGS_KEY);
  settings = normalizeSettings(saved[SETTINGS_KEY]);
  connectTabs();
  connectControls();
  connectSpelling();
  fillVoices();
  if (window.speechSynthesis) speechSynthesis.addEventListener("voiceschanged", fillVoices);
  showSettings();
  showLastSpeedTest();
  checkPage();
}

// ---------------------------------------------------------------- tabs

const TABS = ["read", "spell", "speed"];

function selectTab(name, focus = false) {
  for (const t of TABS) {
    const tab = $("tab-" + t);
    const on = t === name;
    tab.setAttribute("aria-selected", String(on));
    tab.tabIndex = on ? 0 : -1;
    $("panel-" + t).hidden = !on;
    if (on && focus) tab.focus();
  }
  try { localStorage.setItem("dh-popup-tab", name); } catch { /* fine without */ }
  if (name === "spell") $("spell-input").focus();
}

function connectTabs() {
  for (const t of TABS) {
    const tab = $("tab-" + t);
    tab.addEventListener("click", () => selectTab(t));
    tab.addEventListener("keydown", (event) => {
      const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
      if (!step) return;
      event.preventDefault();
      selectTab(TABS[(TABS.indexOf(t) + step + TABS.length) % TABS.length], true);
    });
  }
  let last = "read";
  try { last = localStorage.getItem("dh-popup-tab") || "read"; } catch { /* fine */ }
  selectTab(TABS.includes(last) ? last : "read");
}

// ---------------------------------------------------------------- reading

const MODE_TIPS = {
  basic: "Basic: the page's text, made easier to read.",
  extra: "Extra: also hides menus, sidebars and ads, and centres the article."
};

/** Makes every control match `settings`. */
function showSettings() {
  for (const sw of all('[role="switch"][data-key]')) {
    sw.setAttribute("aria-checked", String(settings[sw.dataset.key]));
  }
  for (const el of all("[data-when]")) el.hidden = !settings[el.dataset.when];
  for (const el of all("[data-group]")) el.classList.toggle("dim", !settings[el.dataset.group]);

  for (const radio of all('input[name="mode"]')) radio.checked = settings.on && radio.value === settings.mode;
  $("mode-tip").textContent = settings.on ? MODE_TIPS[settings.mode] : "Easy-read is off: pick a mode to switch it on.";

  $("size").value = String(settings.size);
  $("size-out").textContent = settings.size + " px";
  $("font").value = settings.font;
  $("rate").value = String(settings.rate);
  $("rate-out").textContent = rateLabel(settings.rate);
  $("ruler-dark").value = String(settings.rulerDark);
  $("ruler-dark-out").textContent = Math.round(settings.rulerDark * 100) + "%";
  for (const radio of all('input[name="spacing"]')) radio.checked = radio.value === settings.spacing;
  for (const radio of all('input[name="tint"]')) radio.checked = radio.value === settings.tint;
  showVoice();
  showPreview();
}

/** The preview uses the same variables a page gets, as if easy-read were on. */
function showPreview() {
  const preview = $("preview");
  const { vars } = easyReadStyle({ ...settings, on: true });
  for (const name of STYLE_VARS) preview.style.removeProperty(name);
  for (const [name, value] of Object.entries(vars)) preview.style.setProperty(name, value);
}

/** Saves a change, e.g. save({ size: 24 }). */
async function save(change) {
  settings = normalizeSettings({ ...settings, ...change });
  showSettings();
  try {
    await chrome.storage.sync.set({ [SETTINGS_KEY]: settings });
  } catch (error) {
    showStatus("Couldn't save: " + error.message);
  }
}

function connectControls() {
  // Every switch, found by its data-key: one line of code for all of them.
  for (const sw of all('[role="switch"][data-key]')) {
    sw.addEventListener("click", () => save({ [sw.dataset.key]: !settings[sw.dataset.key] }));
  }
  for (const radio of all('input[name="mode"]')) {
    radio.addEventListener("change", () => save({ mode: radio.value, on: true }));
  }
  $("full").addEventListener("click", openFull);
  $("size").addEventListener("input", (e) => save({ size: Number(e.target.value) }));
  $("rate").max = String(RATE_MAX);   // the slider ends where the settings do
  $("rate").addEventListener("input", (e) => save({ rate: Number(e.target.value) }));
  $("ruler-dark").addEventListener("input", (e) => save({ rulerDark: Number(e.target.value) }));
  $("font").addEventListener("change", (e) => save({ font: e.target.value }));
  $("voice-lang").addEventListener("change", showVoice);
  $("voice").addEventListener("change", (e) => {
    const voices = { ...settings.voices };
    if (e.target.value) voices[$("voice-lang").value] = e.target.value;
    else delete voices[$("voice-lang").value];
    save({ voices });
  });
  $("test-voice").addEventListener("click", testVoice);
  for (const radio of all('input[name="spacing"]')) {
    radio.addEventListener("change", () => save({ spacing: radio.value }));
  }
  for (const radio of all('input[name="tint"]')) {
    radio.addEventListener("change", () => save({ tint: radio.value }));
  }
  $("open-settings").addEventListener("click", () => { chrome.runtime.openOptionsPage(); window.close(); });
  $("open-guide").addEventListener("click", async () => {
    await chrome.tabs.create({ url: chrome.runtime.getURL("welcome/welcome.html") });
    window.close();
  });
  $("speed-start").addEventListener("click", async () => {
    await chrome.tabs.create({ url: chrome.runtime.getURL("test/speed-test.html") });
    window.close();
  });
}

/** Full mode: the page takes its article out and the background opens the reading tab. */
async function openFull() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;
  showStatus("Opening the reading tab…");
  try {
    const result = await chrome.tabs.sendMessage(tab.id, { type: "open-reader" });
    if (result && result.ok) window.close();
    else showStatus((result && result.error) || "Couldn't open the reading tab.");
  } catch {
    showStatus("Reload this page to use Dyslexia Helper on it.");
  }
}

// ---------------------------------------------------------------- voices

const voiceList = () => (window.speechSynthesis ? speechSynthesis.getVoices() : []);

/** The language list: English and Russian first, then the rest by name. */
function fillVoices() {
  const groups = groupVoices(voiceList());
  const select = $("voice-lang");
  const current = select.value || (groups.has("en") ? "en" : [...groups.keys()][0] || "en");
  const order = [...groups.keys()].sort((a, b) => {
    const rank = (code) => (code === "en" ? 0 : code === "ru" ? 1 : 2);
    return rank(a) - rank(b) || languageName(a).localeCompare(languageName(b));
  });
  select.replaceChildren(...order.map((code) => new Option(`${languageName(code)} (${groups.get(code).length})`, code)));
  if (!order.length) select.append(new Option("No voices on this computer", ""));
  select.value = order.includes(current) ? current : order[0] || "";
  $("voice-tip").hidden = voiceList().some((v) => /natural/i.test(v.name));
  showVoice();
}

/** The voice list for the chosen language, with "Automatic" naming the voice it would pick. */
function showVoice() {
  const lang = $("voice-lang").value;
  const voices = groupVoices(voiceList()).get(lang) || [];
  const select = $("voice");
  const auto = voices[0];
  select.replaceChildren(new Option(auto ? `Automatic: ${voiceLabel(auto)}` : "Automatic", ""));
  for (const v of voices) select.append(new Option(voiceLabel(v), v.voiceURI));
  const chosen = settings.voices[lang];
  select.value = chosen && voices.some((v) => v.voiceURI === chosen) ? chosen : "";
}

function testVoice() {
  if (!window.speechSynthesis) return showStatus("This browser has no voices.");
  const lang = $("voice-lang").value || "en";
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(VOICE_SAMPLES[lang] || VOICE_SAMPLES.en);
  utterance.lang = lang;
  utterance.rate = settings.rate;
  const voice = pickVoice(voiceList(), settings, lang);
  if (voice) utterance.voice = voice;
  speechSynthesis.speak(utterance);
}

// ---------------------------------------------------------------- spelling

let spellTimer = 0;
let spellAsked = 0;

function connectSpelling() {
  $("spell-input").addEventListener("input", () => {
    clearTimeout(spellTimer);
    spellTimer = setTimeout(askSpelling, 180);   // wait for a short pause in typing
  });
}

async function askSpelling() {
  const typed = $("spell-input").value.trim();
  const ask = ++spellAsked;   // a slow old answer must not overwrite a newer one
  if (!typed) {
    $("spell-list").replaceChildren();
    $("spell-note").textContent = "";
    return;
  }
  let result;
  try {
    result = await chrome.runtime.sendMessage({ type: "suggest", word: firstWord(typed) || typed, limit: 6 });
  } catch {
    result = null;
  }
  if (ask !== spellAsked) return;
  showSpelling(typed, result);
}

function showSpelling(typed, result) {
  const list = $("spell-list");
  list.replaceChildren();
  // Words that sound the same (there / their / they're) come first, each with what it means.
  const group = homophoneGroup(firstWord(typed) || typed) || [];
  const inGroup = new Set(group.map((g) => g.word));
  const words = ((result && result.words) || []).filter((s) => !inGroup.has(s.word.toLowerCase()));
  $("spell-note").textContent = !result ? "The word list didn't load. Close and open the popup."
    : group.length ? (result.isWord ? `“${typed}” is a word. These sound the same:` : "These sound the same:")
    : !words.length ? "No ideas for this one. Try writing it another way."
    : result.isWord ? `“${typed}” is a word. These sound or look alike:` : "Did you mean:";
  for (const suggestion of [...group, ...words]) {
    const shown = matchCase(typed, suggestion.word);
    const li = document.createElement("li");
    const hear = document.createElement("button");
    hear.type = "button";
    hear.className = "hear";
    hear.textContent = "▶";
    hear.setAttribute("aria-label", `Hear ${shown}`);
    hear.addEventListener("click", () => speakWord(shown));
    const text = document.createElement("span");
    text.className = "word";
    text.textContent = shown;
    if (suggestion.meaning) {
      const meaning = document.createElement("small");
      meaning.className = "meaning";
      meaning.textContent = suggestion.meaning;
      text.append(meaning);
    }
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "small-button";
    copy.textContent = "Copy";
    copy.setAttribute("aria-label", `Copy ${shown}`);
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(shown);
        $("spell-note").textContent = `Copied “${shown}”.`;
      } catch {
        $("spell-note").textContent = "Couldn't copy here: select the word and press Ctrl+C.";
      }
    });
    li.append(hear, text, copy);
    list.append(li);
  }
}

function speakWord(text) {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en";
  utterance.rate = Math.min(1, settings.rate);
  const voice = pickVoice(voiceList(), settings, "en");
  if (voice) utterance.voice = voice;
  speechSynthesis.speak(utterance);
}

/** The first word of what was typed (spelling.js isn't loaded in the popup). */
function firstWord(text) {
  const match = String(text || "").match(/[A-Za-z']+/);
  return match ? match[0].replace(/^'+|'+$/g, "") : "";
}

/** Same capitals as typed ("Becos" -> "Because"). */
function matchCase(typed, word) {
  if (typed.length > 1 && typed === typed.toUpperCase() && typed !== typed.toLowerCase()) return word.toUpperCase();
  if (typed[0] && typed[0] !== typed[0].toLowerCase()) return word[0].toUpperCase() + word.slice(1);
  return word;
}

// ---------------------------------------------------------------- speed test

async function showLastSpeedTest() {
  let last;
  try {
    last = (await chrome.storage.local.get("speedTest")).speedTest;
  } catch {
    return;
  }
  if (!last || !last.best) return;
  const box = $("speed-last");
  const when = new Date(last.date).toLocaleDateString("en-CA", { month: "short", day: "numeric" });
  box.textContent = `Last test (${when}): fastest with “${LOOKS[last.best] || last.best}”, ${last.bestWpm} words a minute.`;
  box.hidden = false;
}

// ---------------------------------------------------------------- the current tab

/**
 * Tells the user when the current tab can't be changed:
 * Chrome's own pages never allow extensions, and tabs that were already open
 * before the extension was installed need one reload.
 */
async function checkPage() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;
  if (tab.url && !/^(https?|file):/.test(tab.url)) {
    showStatus("Chrome doesn't let extensions change this page.");
    return;
  }
  try {
    await chrome.tabs.sendMessage(tab.id, { type: "ping" });
  } catch {
    showStatus("Reload this page to use Dyslexia Helper on it.");
  }
}

function showStatus(text) {
  $("status").textContent = text;
}

start();
