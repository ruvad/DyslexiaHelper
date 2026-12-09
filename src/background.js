// Dyslexia Helper: the background script (a "service worker").
// It has no page of its own: Chrome wakes it for events and lets it sleep
// again. Its jobs:
//  1. on install: the right-click menu items, and the welcome page with the audio guide,
//  2. spelling suggestions (it loads the word list once per wake-up),
//  3. opening the full reading tab with an article a page sent it,
//  4. the read-aloud keyboard shortcuts: it sends them to the tab that is reading.

importScripts("settings.js", "spelling.js");

const MENU_ID = "dh-spelling";
const READ_ID = "dh-read";

// 1. Chrome remembers menu items, so they are made once, at install or update.
chrome.runtime.onInstalled.addListener((details) => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: MENU_ID, title: "Spelling help for “%s”", contexts: ["selection"] });
    chrome.contextMenus.create({ id: READ_ID, title: "Read aloud", contexts: ["selection", "editable"] });
  });
  if (details.reason === "install") {
    chrome.tabs.create({ url: chrome.runtime.getURL("welcome/welcome.html") });
  }
});

// 2. The word list: 44,000 words, about 10 ms to read and index.
let indexPromise = null;
function spellIndex() {
  if (!indexPromise) {
    indexPromise = fetch(chrome.runtime.getURL("data/words.txt"))
      .then((response) => response.text())
      .then((text) => buildSpellIndex(parseWordList(text)))
      .catch((error) => { indexPromise = null; throw error; });
  }
  return indexPromise;
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab || tab.id === undefined) return;
  const where = { frameId: info.frameId || 0 };
  try {
    if (info.menuItemId === READ_ID) {
      await chrome.tabs.sendMessage(tab.id, { type: "read-aloud", text: info.selectionText || "" }, where);
    } else if (info.menuItemId === MENU_ID) {
      const word = firstWord(info.selectionText);
      if (!word) return;
      const result = suggest(await spellIndex(), word, 6);
      await chrome.tabs.sendMessage(tab.id, { type: "spelling", word, result }, where);
    }
  } catch {
    // The page has no content script (opened before install, or a Chrome page): nothing to show it on.
  }
});

// 3. Opening the reading tab. The article goes into storage.session (memory
//    that Chrome clears when the browser closes) under a fresh key, and the
//    tab reads it back from there. Only the 15 newest articles are kept.
async function openReader(article, tab) {
  const key = "reader-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  await chrome.storage.session.set({ [key]: article });
  const all = await chrome.storage.session.get(null);
  const keys = Object.keys(all).filter((k) => k.startsWith("reader-")).sort();
  if (keys.length > 15) await chrome.storage.session.remove(keys.slice(0, keys.length - 15));
  await chrome.tabs.create({
    url: chrome.runtime.getURL("reader/reader.html#" + key),
    index: tab ? tab.index + 1 : undefined,
    openerTabId: tab ? tab.id : undefined
  });
}

// 4. Keyboard shortcuts. They are "global": they work even when another app is
//    in front. People can change them at chrome://extensions/shortcuts.
const COMMANDS = { "dh-back": "back", "dh-play": "play", "dh-forward": "forward" };

/** The tab that is reading (pages tell us), else the tab in front. */
async function targetTab(tab) {
  const { readingTab } = await chrome.storage.session.get("readingTab");
  if (typeof readingTab === "number") {
    try {
      return await chrome.tabs.get(readingTab);
    } catch {
      // That tab was closed.
    }
  }
  if (tab && tab.id !== undefined) return tab;
  const [active] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return active || null;
}

// 5. Switch keys: line focus or read-aloud on / off, on every page at once (the
//    pages hear the settings change). Chrome allows only four suggested keys,
//    so read-aloud's switch has none at first: people pick one on the shortcuts page.
const TOGGLES = { "dh-ruler": "ruler", "dh-reader": "reader" };

async function toggleSetting(key) {
  const stored = await chrome.storage.sync.get(SETTINGS_KEY);
  const settings = normalizeSettings(stored[SETTINGS_KEY]);
  settings[key] = !settings[key];
  await chrome.storage.sync.set({ [SETTINGS_KEY]: settings });
}

chrome.commands.onCommand.addListener(async (command, tab) => {
  if (TOGGLES[command]) return toggleSetting(TOGGLES[command]);
  const name = COMMANDS[command];
  if (!name) return;
  const target = await targetTab(tab);
  if (!target) return;
  try {
    await chrome.tabs.sendMessage(target.id, { type: "command", name });
  } catch {
    // Not a web page with our script. It may be our own reading tab, which listens here instead.
    chrome.runtime.sendMessage({ type: "command", name, tabId: target.id }).catch(() => {});
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message) return;
  if (message.type === "open-reader" && message.article) {
    openReader(message.article, sender.tab)
      .then(() => sendResponse({ ok: true }))
      .catch((error) => sendResponse({ ok: false, error: String(error && error.message || error) }));
    return true;   // answering later
  }
  if (message.type === "suggest") {
    spellIndex()
      .then((index) => sendResponse(suggest(index, message.word, message.limit || 6)))
      .catch(() => sendResponse({ isWord: false, words: [], error: "The word list didn't load." }));
    return true;
  }
  if (message.type === "playing" && sender.tab) {
    const id = sender.tab.id;
    if (message.on) chrome.storage.session.set({ readingTab: id });
    else {
      chrome.storage.session.get("readingTab").then(({ readingTab }) => {
        if (readingTab === id) chrome.storage.session.remove("readingTab");
      });
    }
  }
});
