// Dyslexia Helper: line focus (the reading ruler).
// The page goes darker except one bright band, so the eye stays on one line.
// The band follows the mouse; while read-aloud speaks, it follows the sentence
// being read (until the mouse moves again). With "Snap" on it sits on the
// text line nearest the mouse instead of on the mouse itself. How dark, which colour, how bright
// and how many lines tall all come from the settings (rulerStyle in settings.js).
// It never blocks clicks (pointer-events: none).

const ruler = { host: null, above: null, band: null, below: null, look: null, x: -1, y: -1, target: null, frame: 0 };

const RULER_CSS = `
  :host { all: initial !important; position: fixed !important; inset: 0 !important;
          pointer-events: none !important; z-index: 2147483646 !important; }
  div { position: fixed; left: 0; right: 0; display: none; }
  .above { top: 0; }
  .below { bottom: 0; border-top: 3px solid #1d6b73; }
`;

function placeRuler() {
  ruler.frame = 0;
  if (!ruler.host) return;
  if (ruler.target) {                                   // read-aloud: the first line of the sentence
    const line = ruler.target.getClientRects()[0];
    if (line) ruler.y = line.top + ruler.look.band / 2 - 4;
  }
  if (ruler.y < 0) ruler.y = Math.round(window.innerHeight / 3);   // before the mouse moves
  if (ruler.x < 0) ruler.x = Math.round(window.innerWidth / 2);
  const width = Math.round(window.innerWidth * ruler.look.width);
  const left = Math.min(Math.max(0, Math.round(ruler.x - width / 2)), window.innerWidth - width);
  ruler.band.style.left = left + "px";
  ruler.band.style.width = width + "px";
  ruler.band.style.right = "auto";
  const top = Math.max(0, Math.round(ruler.y - ruler.look.band / 2));
  const bottom = Math.min(window.innerHeight, top + ruler.look.band);
  ruler.above.style.height = top + "px";
  ruler.band.style.top = top + "px";
  ruler.band.style.height = bottom - top + "px";
  ruler.below.style.top = bottom + "px";
  for (const part of [ruler.above, ruler.band, ruler.below]) part.style.display = "block";
}

function soon() {
  if (!ruler.frame) ruler.frame = requestAnimationFrame(placeRuler);   // at most once per screen refresh
}

/**
 * The top of the text line nearest to (x, y), or null if there is no text
 * within half a band. Looks at the point, then a little above and below it.
 */
function nearestLineY(x, y) {
  const reach = Math.max(12, Math.round(ruler.look.band / 2));
  for (let d = 0; d <= reach; d += 6) {
    for (const dy of d ? [-d, d] : [0]) {
      const caret = document.caretRangeFromPoint ? document.caretRangeFromPoint(x, y + dy) : null;
      if (!caret || caret.startContainer.nodeType !== Node.TEXT_NODE) continue;
      if (!caret.startContainer.textContent.trim()) continue;
      const rect = caret.getClientRects()[0] || caret.getBoundingClientRect();
      if (rect && rect.height > 0 && Math.abs(rect.top + rect.height / 2 - y) <= reach + rect.height) {
        return rect.top;
      }
    }
  }
  return null;
}

function onRulerMove(event) {
  ruler.target = null;
  ruler.x = event.clientX;
  const line = ruler.look.snap ? nearestLineY(event.clientX, event.clientY) : null;
  ruler.y = line === null ? event.clientY : Math.round(line + ruler.look.band / 2 - 4);   // like rulerFollow: the line on top
  soon();
}

/** Read-aloud calls this for every sentence it starts. */
function rulerFollow(range) {
  if (!ruler.host || !range) return;
  ruler.target = range;
  soon();
}

function styleRuler() {
  ruler.above.style.background = ruler.below.style.background = ruler.look.shade;
  ruler.band.style.backdropFilter = ruler.look.bright > 1 ? `brightness(${ruler.look.bright})` : "none";
  // A narrow band: the same darkness on its left and right, clipped to its own row.
  ruler.band.style.boxShadow = ruler.look.width < 1 ? `0 0 0 100vmax ${ruler.look.shade}` : "none";
  ruler.band.style.clipPath = ruler.look.width < 1 ? "inset(0 -100vmax)" : "none";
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
    Object.assign(ruler, { host: null, above: null, band: null, below: null, x: -1, y: -1, target: null });
  }
  if (ruler.host) {
    styleRuler();
    placeRuler();
  }
}
