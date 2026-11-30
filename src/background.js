// Dyslexia Helper: the background script (a "service worker").
// It has no page of its own: Chrome wakes it for events and lets it sleep
// again. It does three jobs:
//  1. the right-click menu item "Spelling help",
//  2. spelling suggestions (it loads the word list once per wake-up),
//  3. opening the full reading tab with an article a page sent it.

importScripts("settings.js", "spelling.js");

const MENU_ID = "dh-spelling";

// 1. The menu item exists from installation on; Chrome remembers it.
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: MENU_ID,
    title: "Spelling help for “%s”",
    contexts: ["selection"]
  });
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
  if (info.menuItemId !== MENU_ID || !tab || tab.id === undefined) return;
  const word = firstWord(info.selectionText);
  if (!word) return;
  const index = await spellIndex();
  const result = suggest(index, word, 6);
  try {
    await chrome.tabs.sendMessage(tab.id, { type: "spelling", word, result }, { frameId: info.frameId || 0 });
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
});
