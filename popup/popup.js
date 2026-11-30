// Dyslexia Helper popup: shows the settings and saves every change.
// Saving is enough: content.js in every open page listens for changes in
// chrome.storage and updates itself at once (see content.js, part 2).

let settings = { ...DEFAULT_SETTINGS };

const $ = (id) => document.getElementById(id);
const all = (selector) => document.querySelectorAll(selector);

async function start() {
  const saved = await chrome.storage.sync.get(SETTINGS_KEY);
  settings = normalizeSettings(saved[SETTINGS_KEY]);
  connectControls();
  fillVoices();
  if (window.speechSynthesis) speechSynthesis.addEventListener("voiceschanged", fillVoices);
  showSettings();
  checkPage();
}

/** Makes every control match `settings`. */
function showSettings() {
  for (const sw of all('[role="switch"][data-key]')) {
    sw.setAttribute("aria-checked", String(settings[sw.dataset.key]));
  }
  for (const el of all("[data-when]")) el.hidden = !settings[el.dataset.when];
  for (const el of all("[data-group]")) el.classList.toggle("dim", !settings[el.dataset.group]);

  $("size").value = String(settings.size);
  $("size-out").textContent = settings.size + " px";
  $("font").value = settings.font;
  $("rate").value = String(settings.rate);
  $("rate-out").textContent = rateLabel(settings.rate);
  if ([...$("voice").options].some((o) => o.value === settings.voice)) $("voice").value = settings.voice;
  for (const radio of all('input[name="spacing"]')) radio.checked = radio.value === settings.spacing;
  for (const radio of all('input[name="tint"]')) radio.checked = radio.value === settings.tint;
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
  $("size").addEventListener("input", (e) => save({ size: Number(e.target.value) }));
  $("rate").addEventListener("input", (e) => save({ rate: Number(e.target.value) }));
  $("font").addEventListener("change", (e) => save({ font: e.target.value }));
  $("voice").addEventListener("change", (e) => save({ voice: e.target.value }));
  $("test-voice").addEventListener("click", testVoice);
  for (const radio of all('input[name="spacing"]')) {
    radio.addEventListener("change", () => save({ spacing: radio.value }));
  }
  for (const radio of all('input[name="tint"]')) {
    radio.addEventListener("change", () => save({ tint: radio.value }));
  }
}

/** Lists the computer's voices, English ones first. They can arrive late, so this runs again on "voiceschanged". */
function fillVoices() {
  if (!window.speechSynthesis) return;
  const select = $("voice");
  const voices = speechSynthesis.getVoices().slice().sort((a, b) => {
    const enA = a.lang.startsWith("en") ? 0 : 1;
    const enB = b.lang.startsWith("en") ? 0 : 1;
    return enA - enB || a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name);
  });
  select.replaceChildren(new Option("Automatic", ""));
  for (const voice of voices) select.append(new Option(`${voice.name} (${voice.lang})`, voice.voiceURI));
  select.value = voices.some((v) => v.voiceURI === settings.voice) ? settings.voice : "";
}

function testVoice() {
  if (!window.speechSynthesis) return showStatus("This browser has no voices.");
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance("Hello! This is how I will read to you.");
  utterance.rate = settings.rate;
  const voice = speechSynthesis.getVoices().find((v) => v.voiceURI === settings.voice);
  if (voice) utterance.voice = voice;
  speechSynthesis.speak(utterance);
}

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
