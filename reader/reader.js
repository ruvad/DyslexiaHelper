// Dyslexia Helper: the full reading tab.
// The background script saved the article in chrome.storage.session under the
// key in this tab's address (reader.html#reader-...). This file reads it,
// cleans it, shows it with your easy-read settings, and starts the player.

window.DH_IN_READER = true;   // read-aloud.js hides its "open reading tab" button here

/** Tags the article may keep. Everything else is unwrapped (its text stays) or dropped. */
const KEEP = new Set(["p", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "blockquote", "pre", "code",
  "em", "strong", "b", "i", "u", "s", "sub", "sup", "br", "hr", "a", "img", "figure", "figcaption", "table",
  "thead", "tbody", "tfoot", "tr", "th", "td", "caption", "dl", "dt", "dd", "abbr", "mark", "q", "cite", "time", "small"]);
/** Tags dropped with everything inside them. */
const DROP = new Set(["script", "style", "noscript", "template", "iframe", "object", "embed", "form", "input",
  "button", "select", "textarea", "svg", "math", "canvas", "video", "audio", "link", "meta"]);

/** A web address, only if it uses one of the allowed protocols ("javascript:" never passes). */
function safeUrl(value, base, protocols) {
  if (!value) return null;
  try {
    const url = new URL(value, base);
    return protocols.includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * Copies the article HTML into OUR document, keeping only safe tags and a few
 * safe attributes. DOMParser builds the copy without running anything in it.
 */
function cleanArticle(html, base) {
  const parsed = new DOMParser().parseFromString(html, "text/html");
  const out = document.createDocumentFragment();
  copyChildren(parsed.body, out, base);
  return out;
}

function copyChildren(from, to, base) {
  for (const node of from.childNodes) {
    const clean = cleanNode(node, base);
    if (clean) to.append(clean);
  }
}

function cleanNode(node, base) {
  if (node.nodeType === Node.TEXT_NODE) return document.createTextNode(node.data);
  if (node.nodeType !== Node.ELEMENT_NODE) return null;
  const tag = node.tagName.toLowerCase();
  if (DROP.has(tag)) return null;
  if (!KEEP.has(tag)) {
    const unwrapped = document.createDocumentFragment();
    copyChildren(node, unwrapped, base);
    return unwrapped;
  }
  const el = document.createElement(tag === "h1" ? "h2" : tag);   // the tab has one h1: the title
  if (tag === "a") {
    const href = safeUrl(node.getAttribute("href"), base, ["http:", "https:", "mailto:"]);
    if (href) {
      el.href = href;
      el.target = "_blank";
      el.rel = "noopener noreferrer";
    }
  } else if (tag === "img") {
    const src = safeUrl(node.getAttribute("src"), base, ["http:", "https:"]);
    if (!src) return null;
    el.src = src;
    el.alt = node.getAttribute("alt") || "";
    el.loading = "lazy";
  } else if (tag === "td" || tag === "th") {
    for (const name of ["colspan", "rowspan"]) {
      const value = node.getAttribute(name);
      if (value && /^\d{1,2}$/.test(value)) el.setAttribute(name, value);
    }
  } else if (tag === "abbr" && node.getAttribute("title")) {
    el.title = node.getAttribute("title");
  }
  copyChildren(node, el, base);
  return el;
}

const $ = (id) => document.getElementById(id);

/** The same marks a page gets, with easy-read always on in this tab. */
function applyLook(settings) {
  const root = document.documentElement;
  const { flags, vars } = easyReadStyle({ ...settings, on: true, mode: "basic" });
  for (const name of STYLE_VARS) root.style.removeProperty(name);
  for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);
  root.setAttribute("data-dh", flags.join(" "));
  root.classList.toggle("no-pictures", !settings.pictures);
  $("pictures").setAttribute("aria-checked", String(settings.pictures));
}

function showArticle(article) {
  document.title = (article.title || "Article") + " · Reading tab";
  $("title").textContent = article.title || "";
  $("site").textContent = article.siteName || "";
  $("byline").textContent = article.byline || "";
  $("article").lang = article.lang || "";
  if (article.lang) document.documentElement.lang = article.lang;
  $("content").replaceChildren(cleanArticle(article.content || "", article.url));
  const original = safeUrl(article.url, undefined, ["http:", "https:", "file:"]);
  if (original) $("original").href = original;
  else $("original").hidden = true;
}

async function start() {
  const key = decodeURIComponent(location.hash.slice(1));
  const stored = key ? await chrome.storage.session.get(key) : {};
  const article = stored[key];
  const saved = await chrome.storage.sync.get(SETTINGS_KEY);
  let settings = normalizeSettings(saved[SETTINGS_KEY]);

  applyLook(settings);
  if (!article) {
    $("article").hidden = true;
    $("original").hidden = true;
    $("status").textContent = "This reading tab has expired (Chrome forgets them when it closes). Go back to the page and press Full again.";
    return;
  }
  showArticle(article);
  readAloudUpdate(settings);
  rulerUpdate(settings);
  firstLettersUpdate(settings, true);

  $("pictures").addEventListener("click", () => {
    chrome.storage.sync.set({ [SETTINGS_KEY]: { ...settings, pictures: !settings.pictures } });
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync" || !changes[SETTINGS_KEY]) return;
    settings = normalizeSettings(changes[SETTINGS_KEY].newValue);
    applyLook(settings);
    readAloudUpdate(settings);
    rulerUpdate(settings);
    firstLettersUpdate(settings, true);
  });

  // The read-aloud keyboard shortcuts. This tab is an extension page, so the
  // background script sends them to every extension page, with the tab's id.
  const me = chrome.tabs && chrome.tabs.getCurrent ? await chrome.tabs.getCurrent() : null;
  chrome.runtime.onMessage.addListener((message) => {
    if (message && message.type === "command" && me && message.tabId === me.id) readerCommand(message.name);
  });
}

start();
