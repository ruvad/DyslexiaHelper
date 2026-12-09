// Dyslexia Helper: line focus (the reading ruler).
// The page goes darker except one bright band, so the eye stays on one line.
//
// The band is measured from the real text: it covers the chosen number of
// lines, each with its own space (halfway to the next line), plus `above` /
// `below` px (rulerBox in settings.js), so it no longer spills onto the line
// underneath. Where it goes:
//  - while read-aloud speaks, the line of the word being said (until the mouse moves),
//  - with "Snap" on, the text line nearest the mouse,
//  - with "Snap" off, centred on the mouse.
// How wide (px or the full window), how dark, which colour and how bright all
// come from the settings (rulerStyle). It never blocks clicks (pointer-events: none).

const ruler = { host: null, above: null, band: null, below: null, look: null, x: -1, y: -1, moved: false, target: null, frame: 0 };

const RULER_CSS = `
  :host { all: initial !important; position: fixed !important; inset: 0 !important;
          pointer-events: none !important; z-index: 2147483646 !important; }
  div { position: fixed; left: 0; right: 0; display: none; }
  .above { top: 0; }
  .below { bottom: 0; border-top: 3px solid #1d6b73; }
`;

/** The distance from one line to the next inside an element (its line-height). */
function linePitch(element, letters) {
  if (!element) return letters * 1.25;
  const style = getComputedStyle(element);
  const height = parseFloat(style.lineHeight);                 // "normal" gives NaN
  const pitch = Number.isFinite(height) && height > 0 ? height : parseFloat(style.fontSize) * 1.2;
  return Math.max(letters, pitch || letters * 1.25);
}

/** The first line of a range: its letters' box ({ top, height }) and the line spacing. */
function measureLine(range) {
  const rect = [...range.getClientRects()].find((r) => r.height > 0);
  if (!rect) return null;
  const node = range.startContainer;
  const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
  return { top: rect.top, height: rect.height, pitch: linePitch(element, rect.height) };
}

/**
 * The text line nearest to (x, y), measured, or null if there is no text
 * within half a band. Looks at the point, then a little above and below it.
 */
function nearestLine(x, y) {
  if (!document.caretRangeFromPoint) return null;
  const reach = Math.max(12, Math.round(ruler.look.band / 2));
  for (let d = 0; d <= reach; d += 6) {
    for (const dy of d ? [-d, d] : [0]) {
      const caret = document.caretRangeFromPoint(x, y + dy);
      if (!caret || caret.startContainer.nodeType !== Node.TEXT_NODE) continue;
      if (!caret.startContainer.textContent.trim()) continue;
      const line = measureLine(caret);
      if (line && Math.abs(line.top + line.height / 2 - y) <= reach + line.height) return line;
    }
  }
  return null;
}

/** The line the band sits on now. */
function currentLine() {
  const look = ruler.look;
  if (ruler.target) {                                       // read-aloud: the word or sentence being said
    const line = measureLine(ruler.target);
    if (line) return line;
  }
  if (ruler.y < 0) ruler.y = Math.round(window.innerHeight / 3);   // before the mouse moves
  if (ruler.x < 0) ruler.x = Math.round(window.innerWidth / 2);
  if (look.snap && ruler.moved) {
    const line = nearestLine(ruler.x, ruler.y);
    if (line) return line;
  }
  // On the mouse itself: the band's middle on the pointer.
  return { top: ruler.y - look.band / 2 + look.above + (look.pitch - look.letters) / 2, height: look.letters, pitch: look.pitch };
}

function placeRuler() {
  ruler.frame = 0;
  if (!ruler.host) return;
  const look = ruler.look;
  const box = rulerBox(currentLine(), look);
  const top = Math.max(0, Math.min(window.innerHeight, box.top));
  const bottom = Math.max(top, Math.min(window.innerHeight, box.top + box.height));

  const full = !(look.width < window.innerWidth);
  const width = full ? window.innerWidth : look.width;
  const left = full ? 0 : Math.min(Math.max(0, Math.round(ruler.x - width / 2)), window.innerWidth - width);
  ruler.band.style.left = left + "px";
  ruler.band.style.width = width + "px";
  ruler.band.style.right = "auto";
  // A narrow band: the same darkness on its left and right, clipped to its own row.
  ruler.band.style.boxShadow = full ? "none" : `0 0 0 100vmax ${look.shade}`;
  ruler.band.style.clipPath = full ? "none" : "inset(0 -100vmax)";

  ruler.above.style.height = top + "px";
  ruler.band.style.top = top + "px";
  ruler.band.style.height = bottom - top + "px";
  ruler.below.style.top = bottom + "px";
  for (const part of [ruler.above, ruler.band, ruler.below]) part.style.display = "block";
}

function soon() {
  if (!ruler.frame) ruler.frame = requestAnimationFrame(placeRuler);   // at most once per screen refresh
}

function onRulerMove(event) {
  ruler.target = null;
  ruler.moved = true;
  ruler.x = event.clientX;
  ruler.y = event.clientY;
  soon();
}

/** Read-aloud calls this with the sentence, then with each word, as they are said. */
function rulerFollow(range) {
  if (!ruler.host || !range) return;
  ruler.target = range;
  soon();
}

function styleRuler() {
  ruler.above.style.background = ruler.below.style.background = ruler.look.shade;
  ruler.band.style.backdropFilter = ruler.look.bright > 1 ? `brightness(${ruler.look.bright})` : "none";
}

function buildRuler() {
  const host = document.createElement("dyslexia-helper-ruler");
  const shadow = host.attachShadow({ mode: "open" });
  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(RULER_CSS);
    shadow.adoptedStyleSheets = [sheet];
  } catch {
    const style = document.createElement("style");
    style.textContent = RULER_CSS;
    shadow.append(style);
  }
  const [above, band, below] = ["above", "band", "below"].map((name) => {
    const part = document.createElement("div");
    part.className = name;
    return part;
  });
  shadow.append(above, band, below);
  document.documentElement.append(host);
  Object.assign(ruler, { host, above, band, below });
  document.addEventListener("mousemove", onRulerMove, { passive: true });
  window.addEventListener("scroll", soon, { passive: true });
  window.addEventListener("resize", soon, { passive: true });
}

/** Called by content.js whenever the settings change. */
function rulerUpdate(settings) {
  ruler.look = rulerStyle(settings);
  if (settings.ruler && !ruler.host) buildRuler();
  if (!settings.ruler && ruler.host) {
    document.removeEventListener("mousemove", onRulerMove);
    window.removeEventListener("scroll", soon);
    window.removeEventListener("resize", soon);
    ruler.host.remove();
    Object.assign(ruler, { host: null, above: null, band: null, below: null, x: -1, y: -1, moved: false, target: null });
  }
  if (ruler.host) {
    styleRuler();
    placeRuler();
  }
}
