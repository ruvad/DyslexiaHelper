// Dyslexia Helper: runs inside every web page (a "content script").
//
// It reads the saved settings and hands them to the parts:
//  - easy-read: marks the page's <html> element, e.g.
//    <html data-dh="on size spacing font tint ..." style="--dh-size: 20px; ...">
//    and easy-read.css does the actual restyling,
//  - Extra mode (declutter.js): hides what isn't the article,
//  - read-aloud (read-aloud.js): the player, the section bar and the ▶ beside paragraphs,
//  - line focus (ruler.js), first letters (first-letters.js),
//  - the spelling check while typing (typing-check.js, off until switched on).
// All the other files run before this one (see manifest.json), so their
// functions exist here.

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
let extraOn = false;

/** Extra mode (declutter.js) needs the finished page, so it runs after the body exists,
 *  and once more when everything has loaded (some sites add their article late). */
function updateExtra() {
  const want = !!(currentSettings && currentSettings.on && currentSettings.mode === "extra");
  if (want === extraOn) return;
  extraOn = want;
  applyDeclutter(want);
  if (want && document.readyState !== "complete") {
    window.addEventListener("load", () => { if (extraOn) applyDeclutter(true); }, { once: true });
  }
}

function useSettings(saved) {
  const settings = normalizeSettings(saved);
  currentSettings = settings;
  applyEasyRead(settings);
  whenBodyReady(() => {
    readAloudUpdate(currentSettings);
    rulerUpdate(currentSettings);
    firstLettersUpdate(currentSettings);
    typingCheckUpdate(currentSettings);
    updateExtra();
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

// 4. Messages from the popup and the background script:
//    "ping"        the popup asks "are you here?" to know if this page can be changed
//    "open-reader" the popup's Full button: take the article out and open the reading tab
//    "spelling"    suggestions for the word you right-clicked (spell-bubble.js shows them)
//    "command"     a read-aloud keyboard shortcut: back, play or forward
//    "read-aloud"  right-click → Read aloud: the selection or the text box
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message) return;
  if (message.type === "ping") {
    sendResponse({ ok: true });
  } else if (message.type === "open-reader") {
    openFullMode().then(sendResponse);
    return true;   // "I'll answer later": keeps the message channel open for the async answer
  } else if (message.type === "spelling") {
    showSpellBubble(message);
    sendResponse({ ok: true });
  } else if (message.type === "command") {
    sendResponse({ ok: readerCommand(message.name) });
  } else if (message.type === "read-aloud") {
    sendResponse({ ok: readFromMenu(message.text) });
  }
});
