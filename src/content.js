// Dyslexia Helper: runs inside every web page (a "content script").
//
// It reads the saved settings and hands them to the three parts:
//  - easy-read: marks the page's <html> element, e.g.
//    <html data-dh="on size spacing font tint ..." style="--dh-size: 20px; ...">
//    and easy-read.css does the actual restyling,
//  - read-aloud (read-aloud.js): the player,
//  - the reading ruler (ruler.js).
// settings.js, sentences.js, reading.js, read-aloud.js and ruler.js run
// before this file (see manifest.json), so their functions exist here.

/** Puts the marks on <html>, or removes them when easy-read is off. */
function applyEasyRead(settings) {
  const root = document.documentElement;
  if (!root) return;
  const { flags, vars } = easyReadStyle(settings);

  for (const name of STYLE_VARS) root.style.removeProperty(name);
  for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);

  if (flags.length) root.setAttribute("data-dh", flags.join(" "));
  else root.removeAttribute("data-dh");
}

/** Runs fn now if the page has a <body>, otherwise as soon as it has one. */
function whenBodyReady(fn) {
  if (document.body) fn();
  else document.addEventListener("DOMContentLoaded", fn, { once: true });
}

let currentSettings = null;

function useSettings(saved) {
  const settings = normalizeSettings(saved);
  currentSettings = settings;
  applyEasyRead(settings);
  whenBodyReady(() => {
    readAloudUpdate(currentSettings);
    rulerUpdate(currentSettings);
  });
}

// 1. On page load: read the saved settings once.
chrome.storage.sync.get(SETTINGS_KEY).then((saved) => useSettings(saved[SETTINGS_KEY]));

// 2. Live: when the popup (or the player's speed buttons) saves a change,
//    every open page hears it here.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "sync" && changes[SETTINGS_KEY]) useSettings(changes[SETTINGS_KEY].newValue);
});

// 3. Some sites rewrite <html>'s attributes while they run (single-page apps).
//    If our marks disappear, put them back. The check only asks "is each of
//    our variables there at all?", never "is it exactly the same text?":
//    an exact-text check could disagree with itself and loop forever.
function marksAreThere(settings) {
  const root = document.documentElement;
  const { flags, vars } = easyReadStyle(settings);
  if ((root.getAttribute("data-dh") || "") !== flags.join(" ")) return false;
  return Object.keys(vars).every((name) => root.style.getPropertyValue(name) !== "");
}

if (document.documentElement) {
  new MutationObserver(() => {
    if (currentSettings !== null && !marksAreThere(currentSettings)) applyEasyRead(currentSettings);
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-dh", "style"] });
}

// 4. The popup asks "are you here?" to know if this page can be changed.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message && message.type === "ping") sendResponse({ ok: true });
});
