// Dyslexia Helper: Extra mode — makes a page less busy.
//
// The idea ("keep the path"): find the element that holds the article, then
// walk from it up to <body> and hide every SIBLING along the way. Whatever is
// not on the path to the article (menus, sidebars, footers, ads) disappears,
// whatever the site calls it. Inside the article, small clutter boxes go too.
// Nothing is deleted: elements only get a data-dh-hide mark, which
// easy-read.css turns into display:none while Extra mode is on.

/** Boxes inside an article that are rarely part of the reading. */
const CLUTTER = [
  "nav", "aside", "footer", "iframe", "[role='navigation']", "[role='complementary']",
  "[class*='advert' i]", "[id*='advert' i]", "[class*='sponsor' i]", "[class*='newsletter' i]",
  "[class*='cookie' i]", "[class*='related' i]", "[class*='share' i]", "[class*='social' i]",
  "[class*='comment' i]", "[id*='comment' i]", "[class*='sidebar' i]", "[id*='sidebar' i]",
  "[class*='promo' i]", "[class*='editsection' i]"
].join(", ");

/** Never hide our own elements, or invisible machinery. */
const NEVER_HIDE = "script, style, link, meta, noscript, template, dyslexia-helper-player, dyslexia-helper-section, dyslexia-helper-ruler, dyslexia-helper-para, dyslexia-helper-spell, dyslexia-helper-chip";

/** How much paragraph text an element holds (letters in its <p>s). */
function paragraphText(element) {
  let total = 0;
  for (const p of element.querySelectorAll("p")) total += (p.textContent || "").trim().length;
  return total;
}

/**
 * The element that holds the article.
 * 1. An <article>, <main> or role=main with real text; when one sits inside
 *    another and holds almost the same text, the inner (tighter) one wins.
 * 2. Otherwise: the element whose own <p> children hold the most text.
 * null when the page has no clear article (then Extra mode does nothing).
 */
function findMainContent(doc = document) {
  const candidates = [...doc.querySelectorAll("article, main, [role='main']")]
    .map((el) => ({ el, text: paragraphText(el) }))
    .filter((c) => c.text >= 200);
  if (candidates.length) {
    const most = Math.max(...candidates.map((c) => c.text));
    const strong = candidates.filter((c) => c.text >= most * 0.8);
    // the deepest of the strong ones: it contains no other strong candidate
    const tight = strong.find((c) => !strong.some((o) => o !== c && c.el.contains(o.el)));
    return (tight || strong[0]).el;
  }
  const scores = new Map();
  for (const p of doc.querySelectorAll("p")) {
    const length = (p.textContent || "").trim().length;
    if (length < 40 || !p.parentElement) continue;
    scores.set(p.parentElement, (scores.get(p.parentElement) || 0) + length);
  }
  let best = null;
  let bestScore = 200;
  for (const [el, score] of scores) if (score > bestScore) { best = el; bestScore = score; }
  return best;
}

/** Removes every mark Extra mode made. */
function clearDeclutter(doc = document) {
  for (const name of ["data-dh-hide", "data-dh-main", "data-dh-path"]) {
    for (const el of doc.querySelectorAll(`[${name}]`)) el.removeAttribute(name);
  }
}

/** Hides small clutter boxes inside `root`, but never a big part of the reading. */
function hideClutterInside(root, total) {
  for (const el of root.querySelectorAll(CLUTTER)) {
    if (el.matches(NEVER_HIDE) || el.closest("[data-dh-hide]")) continue;
    if (paragraphText(el) > total * 0.3) continue;
    el.setAttribute("data-dh-hide", "");
  }
}

/**
 * Switches Extra mode's marks on or off. Returns what it found, for tests:
 * { main, hidden } where hidden counts the elements it hid.
 */
function applyDeclutter(on, doc = document) {
  clearDeclutter(doc);
  if (!on || !doc.body) return { main: null, hidden: 0 };
  const main = findMainContent(doc);
  if (!main || main === doc.body) return { main: null, hidden: 0 };

  main.setAttribute("data-dh-main", "");
  const title = doc.querySelector("h1");
  const keep = title && !main.contains(title) ? title : null;   // a title outside the article stays
  const total = paragraphText(main) || 1;

  for (let node = main; node && node !== doc.body; node = node.parentElement) {
    const parent = node.parentElement;
    if (!parent) break;
    if (parent !== doc.body) parent.setAttribute("data-dh-path", "");
    for (const sibling of parent.children) {
      if (sibling === node || sibling.matches(NEVER_HIDE)) continue;
      if (keep && sibling.contains(keep)) {
        hideClutterInside(sibling, total);   // keep the title's box, tidy what's around it
        continue;
      }
      sibling.setAttribute("data-dh-hide", "");
    }
  }
  hideClutterInside(main, total);
  return { main, hidden: doc.querySelectorAll("[data-dh-hide]").length };
}
