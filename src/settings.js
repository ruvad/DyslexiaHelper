// Dyslexia Helper: the settings, and how they turn into page styles.
//
// Used in three places: the popup, content.js (inside every web page)
// and tests/tests.html. That's why this file has no chrome.* and no
// document: only plain data and pure functions, so the tests can check them.

/** The key the settings are saved under in chrome.storage.sync. */
const SETTINGS_KEY = "settings";

/** What a brand-new user gets. */
const DEFAULT_SETTINGS = Object.freeze({
  on: false,         // easy-read mode switched on?
  size: 20,          // text size in px
  spacing: "wide",   // a key of SPACINGS
  font: "verdana",   // a key of FONTS
  tint: "cream",     // a key of TINTS
  shortLines: true   // keep lines to about 60 characters
});

const SIZE_MIN = 16;
const SIZE_MAX = 32;
const SIZE_STEP = 2;

/**
 * Spacing presets. Letter, word and line spacing grow together on purpose:
 * wider letters without wider words made reading slower in a study with
 * 128 children (Galliussi et al., 2020).
 */
const SPACINGS = Object.freeze({
  normal: { letter: "0em",    word: "0em",    line: "1.5" },
  wide:   { letter: "0.06em", word: "0.16em", line: "1.8" },
  wider:  { letter: "0.12em", word: "0.32em", line: "2.1" }
});

/** Font choices. null means "keep the page's own font". */
const FONTS = Object.freeze({
  verdana:      '"Verdana", "DejaVu Sans", sans-serif',
  arial:        '"Arial", "Helvetica", sans-serif',
  opendyslexic: '"DH OpenDyslexic", "Verdana", sans-serif',
  page:         null
});

/** Background tints. null means "keep the page's own colours". */
const TINTS = Object.freeze({
  none:   null,
  cream:  { bg: "#fbf5e6", text: "#222222", link: "#1d4f91" },
  peach:  { bg: "#fde8d7", text: "#222222", link: "#1d4f91" },
  yellow: { bg: "#fff7c2", text: "#222222", link: "#1d4f91" },
  mint:   { bg: "#dff3ef", text: "#222222", link: "#1d4f91" },
  dark:   { bg: "#1f1f1f", text: "#ece6d8", link: "#9cc2ff" }
});

/** Every CSS variable easyReadStyle can set, so content.js can clear them. */
const STYLE_VARS = Object.freeze([
  "--dh-size", "--dh-letter", "--dh-word", "--dh-line", "--dh-width",
  "--dh-font", "--dh-bg", "--dh-text", "--dh-link"
]);

/**
 * Takes whatever came out of storage (maybe nothing, maybe an old or broken
 * object) and returns complete, valid settings. Unknown values fall back to
 * the defaults, so a bad value can never break a page.
 */
function normalizeSettings(raw) {
  const s = { ...DEFAULT_SETTINGS };
  if (!raw || typeof raw !== "object") return s;

  if (typeof raw.on === "boolean") s.on = raw.on;
  if (typeof raw.shortLines === "boolean") s.shortLines = raw.shortLines;

  if (typeof raw.size === "number" && Number.isFinite(raw.size)) {
    const stepped = Math.round(raw.size / SIZE_STEP) * SIZE_STEP;
    s.size = Math.min(SIZE_MAX, Math.max(SIZE_MIN, stepped));
  }

  if (Object.hasOwn(SPACINGS, raw.spacing)) s.spacing = raw.spacing;
  if (Object.hasOwn(FONTS, raw.font)) s.font = raw.font;
  if (Object.hasOwn(TINTS, raw.tint)) s.tint = raw.tint;
  return s;
}

/**
 * Turns settings into what the page needs:
 *  - flags: words for the data-dh attribute on <html> ("on", "font", "tint", "short")
 *  - vars:  CSS variables for easy-read.css ("--dh-size": "20px", ...)
 * When easy-read is off, both are empty and the page is left alone.
 */
function easyReadStyle(settings) {
  const s = normalizeSettings(settings);
  if (!s.on) return { flags: [], vars: {} };

  const spacing = SPACINGS[s.spacing];
  const flags = ["on"];
  const vars = {
    "--dh-size": s.size + "px",
    "--dh-letter": spacing.letter,
    "--dh-word": spacing.word,
    "--dh-line": spacing.line,
    "--dh-width": s.shortLines ? "60ch" : "none"
  };

  if (FONTS[s.font]) {
    flags.push("font");
    vars["--dh-font"] = FONTS[s.font];
  }

  const tint = TINTS[s.tint];
  if (tint) {
    flags.push("tint");
    vars["--dh-bg"] = tint.bg;
    vars["--dh-text"] = tint.text;
    vars["--dh-link"] = tint.link;
  }

  if (s.shortLines) flags.push("short");
  return { flags, vars };
}
