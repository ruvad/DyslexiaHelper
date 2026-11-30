// Dyslexia Helper: the settings, and how they turn into page styles.
//
// Used in three places: the popup, the page scripts (content.js and friends)
// and tests/tests.html. That's why this file has no chrome.* and no
// document: only plain data and pure functions, so the tests can check them.

/** The key the settings are saved under in chrome.storage.sync. */
const SETTINGS_KEY = "settings";

/** What a brand-new user gets. Every part has its own on/off switch. */
const DEFAULT_SETTINGS = Object.freeze({
  // Easy-read: the main switch, the mode, then each part
  on: false,
  mode: "basic",                        // "basic" = restyle; "extra" = also hide the clutter
  bigText: true,     size: 20,          // text size in px
  spaced: true,      spacing: "wide",   // a key of SPACINGS
  fontOn: true,      font: "verdana",   // a key of FONTS
  tintOn: true,      tint: "cream",     // a key of TINTS
  shortLines: true,                     // lines of about 60 characters
  noItalics: true,                      // slanted text becomes upright bold
  leftAlign: true,                      // no justified text
  calm: false,                          // stop animations and moving things

  // Read-aloud
  reader: true,      // show the player on pages
  rate: 1,           // speed, 0.5 to 2
  voice: "",         // version 0.1's single voice choice; still used if it fits the language
  voices: Object.freeze({}),  // a voice per language: { en: voiceURI, ru: voiceURI }; missing = automatic
  highlight: true,   // highlight the sentence being read
  follow: true,      // scroll so the sentence stays in view
  paraButtons: true, // a ▶ button beside the paragraph under the mouse

  // Extras
  ruler: false,      // reading ruler: a clear band follows the mouse
  pictures: true     // show pictures in the full reading tab
});

/** The page modes. "full" is not one of them: it opens a reading tab instead. */
const MODES = Object.freeze(["basic", "extra"]);

const SIZE_MIN = 16;
const SIZE_MAX = 32;
const SIZE_STEP = 2;

const RATE_MIN = 0.5;
const RATE_MAX = 2;
const RATE_STEP = 0.1;

/**
 * Spacing levels. Letter, word and line spacing grow together on purpose:
 * wider letters without wider words made reading slower in a study with
 * 128 children (Galliussi et al., 2020).
 */
const SPACINGS = Object.freeze({
  wide:  { letter: "0.06em", word: "0.16em", line: "1.8" },
  wider: { letter: "0.12em", word: "0.32em", line: "2.1" }
});

/** Font choices (used when the Font part is on). */
const FONTS = Object.freeze({
  verdana:      '"Verdana", "DejaVu Sans", sans-serif',
  arial:        '"Arial", "Helvetica", sans-serif',
  comic:        '"Comic Sans MS", "Comic Neue", "Verdana", sans-serif',
  opendyslexic: '"DH OpenDyslexic", "Verdana", sans-serif'
});

/** Background tints (used when the Background part is on). */
const TINTS = Object.freeze({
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

/** The on/off settings, so normalizeSettings can treat them all the same way. */
const SWITCHES = Object.freeze([
  "on", "bigText", "spaced", "fontOn", "tintOn", "shortLines", "noItalics",
  "leftAlign", "calm", "reader", "highlight", "follow", "paraButtons", "ruler", "pictures"
]);

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const isNumber = (value) => typeof value === "number" && Number.isFinite(value);

/**
 * Takes whatever came out of storage (maybe nothing, maybe an old or broken
 * object) and returns complete, valid settings. Unknown values fall back to
 * the defaults, so a bad value can never break a page.
 */
function normalizeSettings(raw) {
  const s = { ...DEFAULT_SETTINGS, voices: {} };   // a fresh object: the default must never change
  if (!raw || typeof raw !== "object") return s;

  if (MODES.includes(raw.mode)) s.mode = raw.mode;
  if (raw.voices && typeof raw.voices === "object" && !Array.isArray(raw.voices)) {
    for (const [lang, uri] of Object.entries(raw.voices).slice(0, 30)) {
      if (/^[a-z]{2,3}$/.test(lang) && typeof uri === "string" && uri && uri.length <= 300) s.voices[lang] = uri;
    }
  }

  for (const key of SWITCHES) {
    if (typeof raw[key] === "boolean") s[key] = raw[key];
  }

  if (isNumber(raw.size)) {
    s.size = clamp(Math.round(raw.size / SIZE_STEP) * SIZE_STEP, SIZE_MIN, SIZE_MAX);
  }
  if (isNumber(raw.rate)) {
    s.rate = clamp(Math.round(raw.rate / RATE_STEP) * RATE_STEP, RATE_MIN, RATE_MAX);
    s.rate = Math.round(s.rate * 10) / 10;   // 1.1, not 1.1000000000000001
  }
  if (typeof raw.voice === "string" && raw.voice.length <= 300) s.voice = raw.voice;

  if (Object.hasOwn(SPACINGS, raw.spacing)) s.spacing = raw.spacing;
  if (Object.hasOwn(FONTS, raw.font)) s.font = raw.font;
  if (Object.hasOwn(TINTS, raw.tint)) s.tint = raw.tint;

  // Settings saved by version 0.1 used choices instead of switches.
  if (raw.spacing === "normal") s.spaced = false;
  if (raw.font === "page") s.fontOn = false;
  if (raw.tint === "none") s.tintOn = false;
  return s;
}

/**
 * Turns settings into what the page needs:
 *  - flags: words for the data-dh attribute on <html>, one per part that is on
 *  - vars:  CSS variables for easy-read.css ("--dh-size": "20px", ...)
 * When easy-read is off, both are empty and the page is left alone.
 */
function easyReadStyle(settings) {
  const s = normalizeSettings(settings);
  if (!s.on) return { flags: [], vars: {} };

  const flags = ["on"];
  const vars = {};

  if (s.bigText) {
    flags.push("size");
    vars["--dh-size"] = s.size + "px";
  }
  if (s.spaced) {
    const spacing = SPACINGS[s.spacing];
    flags.push("spacing");
    vars["--dh-letter"] = spacing.letter;
    vars["--dh-word"] = spacing.word;
    vars["--dh-line"] = spacing.line;
  }
  if (s.fontOn) {
    flags.push("font");
    vars["--dh-font"] = FONTS[s.font];
  }
  if (s.tintOn) {
    const tint = TINTS[s.tint];
    flags.push("tint");
    vars["--dh-bg"] = tint.bg;
    vars["--dh-text"] = tint.text;
    vars["--dh-link"] = tint.link;
  }
  if (s.shortLines) {
    flags.push("short");
    vars["--dh-width"] = "60ch";
  }
  if (s.noItalics) flags.push("upright");
  if (s.leftAlign) flags.push("left");
  if (s.calm) flags.push("calm");
  if (s.mode === "extra") flags.push("extra");
  return { flags, vars };
}

/** "1.2×": the speed as the player and the popup show it. */
function rateLabel(rate) {
  return rate.toFixed(1) + "×";
}

/** How tall the reading ruler's clear band is, in px: about one and a half lines. */
function rulerBand(settings) {
  const s = normalizeSettings(settings);
  const size = s.on && s.bigText ? s.size : 18;
  const line = s.on && s.spaced ? parseFloat(SPACINGS[s.spacing].line) : 1.5;
  return Math.round(size * line * 1.5);
}
