// Dyslexia Helper: Full mode, the page side.
// Takes the article out of the page with Mozilla's Readability (the engine of
// Firefox's Reader View, lib/Readability.js) and hands it to the background
// script, which opens it in the reading tab (reader/reader.html).

/** Makes text safe to put inside HTML. */
function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/** When Readability finds no article: the page's own headings and paragraphs, as plain text. */
function fallbackArticle(doc) {
  const tags = "h1, h2, h3, p, li, blockquote";
  const parts = [];
  for (const el of doc.querySelectorAll(tags)) {
    if (el.parentElement && el.parentElement.closest(tags)) continue;   // inside another block
    if (el.closest("nav, aside, footer, [role='navigation'], [aria-hidden='true']")) continue;
    const text = (el.textContent || "").replace(/\s+/g, " ").trim();
    if (text.length < 2) continue;
    const tag = el.tagName.toLowerCase() === "li" ? "p" : el.tagName.toLowerCase();
    parts.push(`<${tag}>${escapeHtml(text)}</${tag}>`);
  }
  if (!parts.length) return null;
  return { title: doc.title, content: `<div>${parts.join("")}</div>`, textContent: parts.join(" ") };
}

/**
 * The article of this page: { title, byline, siteName, content (HTML), lang, url }.
 * Readability changes the document it reads, so it gets a copy (cloneNode).
 */
function extractArticle(doc = document) {
  let article = null;
  try {
    if (typeof Readability === "function") article = new Readability(doc.cloneNode(true)).parse();
  } catch {
    article = null;
  }
  if (!article || !article.content || (article.textContent || "").trim().length < 200) {
    article = fallbackArticle(doc) || article;
  }
  if (!article || !article.content) return null;
  return {
    title: (article.title || doc.title || "").trim(),
    byline: (article.byline || "").trim(),
    siteName: (article.siteName || location.hostname || "").trim(),
    content: article.content,
    lang: article.lang || doc.documentElement.lang || "",
    url: location.href
  };
}

/** Asks the background script to open the reading tab. Resolves { ok, error }. */
async function openFullMode() {
  const article = extractArticle();
  if (!article) return { ok: false, error: "This page has no article to open." };
  try {
    return await chrome.runtime.sendMessage({ type: "open-reader", article });
  } catch (error) {
    return { ok: false, error: String(error && error.message || error) };
  }
}
