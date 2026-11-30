// Dyslexia Helper: reading ruler.
// A clear band follows the mouse and the rest of the page is dimmed, so the
// eye stays on one line. It never blocks clicks (pointer-events: none).

const ruler = { host: null, above: null, below: null, band: 40, y: -1, frame: 0 };

const RULER_CSS = `
  :host { all: initial !important; position: fixed !important; inset: 0 !important;
          pointer-events: none !important; z-index: 2147483646 !important; }
  .shade { position: fixed; left: 0; right: 0; background: rgba(20, 20, 20, 0.38); display: none; }
  .above { top: 0; }
  .below { bottom: 0; border-top: 3px solid #1d6b73; }
`;

function placeRuler() {
  ruler.frame = 0;
  if (!ruler.host || ruler.y < 0) return;
  const top = Math.max(0, ruler.y - ruler.band / 2);
  const bottom = Math.min(window.innerHeight, ruler.y + ruler.band / 2);
  ruler.above.style.height = top + "px";
  ruler.below.style.top = bottom + "px";
  ruler.above.style.display = ruler.below.style.display = "block";
}

function onRulerMove(event) {
  ruler.y = event.clientY;
  if (!ruler.frame) ruler.frame = requestAnimationFrame(placeRuler);   // at most once per screen refresh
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
  const above = document.createElement("div");
  above.className = "shade above";
  const below = document.createElement("div");
  below.className = "shade below";
  shadow.append(above, below);
  document.documentElement.append(host);
  Object.assign(ruler, { host, above, below });
  document.addEventListener("mousemove", onRulerMove, { passive: true });
}

/** Called by content.js whenever the settings change. */
function rulerUpdate(settings) {
  ruler.band = rulerBand(settings);
  if (settings.ruler && !ruler.host) buildRuler();
  if (!settings.ruler && ruler.host) {
    document.removeEventListener("mousemove", onRulerMove);
    ruler.host.remove();
    Object.assign(ruler, { host: null, above: null, below: null, y: -1 });
  }
  placeRuler();
}
