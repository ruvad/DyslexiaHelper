// Dyslexia Helper: first letters.
// Colours the first letter of every word, or of every sentence, so the eye
// finds where each one starts. It uses the CSS Custom Highlight API: the
// page's HTML is not changed at all, so no site breaks. The colours are in
// easy-read.css (::highlight(dh-first)). Words.js finds the letters.
//
// It works on reading blocks (paragraphs, list items, headings...), one block
// at a time, so a word split over two tags (<b>H</b>ello) still counts once.
// Like read-aloud, it skips what isn't the article: menus, sidebars, footers.

const first = { mode: "off", timer: 0, observer: null };

/** No first letters in code, maths, pictures or text you are typing. */
const FIRST_SKIP = "pre, code, kbd, samp, math, svg, [contenteditable=''], [contenteditable='true'], [contenteditable='plaintext-only']";
const FIRST_MAX = 30000;   // letters: plenty for a very long article

const canHighlight = () => !!(window.CSS && CSS.highlights && typeof Highlight === "function");

/** Light text (a dark page) gets a light colour; dark text a dark one. */
function pageHasLightText() {
  const rgb = (getComputedStyle(document.body).color.match(/\d+(\.\d+)?/g) || []).map(Number);
  if (rgb.length < 3) return false;
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2] > 140;
}

function paintFirstLetters() {
  first.timer = 0;
  if (!canHighlight()) return;
  if (first.mode === "off" || !document.body) {
    CSS.highlights.delete("dh-first");
    document.documentElement.removeAttribute("data-dh-first");
    return;
  }
  const ranges = [];
  const blocks = [...document.body.querySelectorAll(TEXT_BLOCKS)]
    .filter((el) => !(el.parentElement && el.parentElement.closest(TEXT_BLOCKS)));   // outer blocks only
  for (const block of blocks) {
    if (ranges.length >= FIRST_MAX) break;
    if (block.closest(FIRST_SKIP) || block.closest(NEVER_READ) || block.closest(NOT_ARTICLE)) continue;   // not in menus or sidebars
    const pieces = textPieces(block).filter((p) => !p.node.parentElement.closest(FIRST_SKIP));
    if (!pieces.length) continue;
    const lengths = pieces.map((p) => p.end - p.start);
    const joined = pieces.map((p) => p.node.data.slice(p.start, p.end)).join("");
    for (const offset of firstLetterOffsets(joined, first.mode)) {
      const at = locate(lengths, offset);
      if (!at) continue;
      const piece = pieces[at.index];
      const range = new Range();
      range.setStart(piece.node, piece.start + at.offset);
      range.setEnd(piece.node, piece.start + at.offset + 1);
      ranges.push(range);
    }
  }
  document.documentElement.setAttribute("data-dh-first", pageHasLightText() ? "light" : "dark");
  CSS.highlights.set("dh-first", new Highlight(...ranges));
}

/** Pages that add text later (feeds, "load more") get painted again, at most every 1.5 s. */
function paintSoon() {
  if (!first.timer) first.timer = setTimeout(paintFirstLetters, 1500);
}

/** Called by content.js (and the reading tab) whenever the settings change. */
function firstLettersUpdate(settings, always = false) {
  const mode = (settings.on || always) ? settings.firstLetters : "off";
  if (mode === first.mode && mode === "off") return;
  first.mode = mode;
  clearTimeout(first.timer);
  first.timer = 0;
  if (mode !== "off" && !first.observer && document.body) {
    first.observer = new MutationObserver(paintSoon);
    first.observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (mode === "off" && first.observer) {
    first.observer.disconnect();
    first.observer = null;
  }
  // A moment later, so the new colours (tint) are on the page when the text colour is checked.
  first.timer = setTimeout(paintFirstLetters, 0);
}
