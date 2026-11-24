// Dyslexia Helper popup: shows the settings and saves every change.
// Saving is enough: content.js in every open page listens for changes in
// chrome.storage and restyles itself at once (see content.js, part 2).

let settings = { ...DEFAULT_SETTINGS };

const $ = (id) => document.getElementById(id);

async function start() {
  const saved = await chrome.storage.sync.get(SETTINGS_KEY);
  settings = normalizeSettings(saved[SETTINGS_KEY]);
  showSettings();
  connectControls();
  checkPage();
}

/** Makes every control match `settings`. */
function showSettings() {
  $("switch").setAttribute("aria-checked", String(settings.on));
  document.body.classList.toggle("is-off", !settings.on);

  $("size").value = String(settings.size);
  $("size-out").textContent = settings.size + " px";
  $("font").value = settings.font;
  $("shortLines").checked = settings.shortLines;
  for (const radio of document.querySelectorAll('input[name="spacing"]')) {
    radio.checked = radio.value === settings.spacing;
  }
  for (const radio of document.querySelectorAll('input[name="tint"]')) {
    radio.checked = radio.value === settings.tint;
  }
  showPreview();
}

/** The preview uses the same variables a page would get, as if easy-read were on. */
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
  $("switch").addEventListener("click", () => save({ on: !settings.on }));
  $("size").addEventListener("input", (e) => save({ size: Number(e.target.value) }));
  $("font").addEventListener("change", (e) => save({ font: e.target.value }));
  $("shortLines").addEventListener("change", (e) => save({ shortLines: e.target.checked }));
  for (const radio of document.querySelectorAll('input[name="spacing"]')) {
    radio.addEventListener("change", () => save({ spacing: radio.value }));
  }
  for (const radio of document.querySelectorAll('input[name="tint"]')) {
    radio.addEventListener("change", () => save({ tint: radio.value }));
  }
}

/**
 * Tells the user when the current tab can't be restyled:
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
