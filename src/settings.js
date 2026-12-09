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
  firstLetters: "off",                  // "off" | "words" | "sentences": colour the first letters

  // Read-aloud
  reader: true,      // show the player on pages
  rate: 1,           // speed, 0.5 to 1.3 (testers: faster voices get hard to understand)
  voice: "",         // version 0.1's single voice choice; still used if it fits the language
  voices: Object.freeze({}),  // a voice per language: { en: voiceURI, ru: voiceURI }; missing = automatic
  highlight: true,   // highlight the sentence being read
  highlightWord: true, // ...and the word being said in it, brighter
  follow: true,      // scroll gently so the words being read stay in view
  paraButtons: true, // a ▶ button beside the paragraph under the mouse
  autoplay: true,    // when a section ends, go on to the next one
  skip: 10,          // seconds the rewind / forward buttons and keys jump
  jumpKey: "alt",    // "Jump to a word": the key to hold ("alt" | "ctrl" | "shift" | "none") or "off"
  jumpMouse: "click", // ...and the mouse action: "click" | "double" | "middle"
  playerRight: 16,   // where the player is: px from the window's right edge...
  playerBottom: 16,  // ...and from its bottom edge (moved by dragging its grip)
  playerMin: false,  // the player hidden away as one small round button

  // Line focus (the reading ruler): a bright band at the mouse, the rest darker
  ruler: false,
  rulerDark: 0.55,   // how dark the rest of the page gets, 0 to 0.95
  rulerBright: 0.15, // how much brighter the band is, 0 to 0.5
  rulerColor: "black", // a key of RULER_COLORS: the colour of the darkness
  rulerLines: 2,     // how many lines tall the band is, 1 to 5
  rulerWidth: 2000,  // how wide the band is in px, 200 to 2000 (2000 = the full window)
  rulerAbove: 0,     // px added above the first line's own space (negative: less), -10 to 40
  rulerBelow: 0,     // px added below the last line's own space (negative: less), -10 to 40
  rulerSnap: true,   // the band sits on the text line nearest the mouse, not on the mouse

  // Extras
  pictures: true,    // show pictures in the full reading tab
  checkTyping: false // suggest the right spelling while typing in text boxes
});

/** First-letter colouring choices. */
const FIRST_MODES = Object.freeze(["off", "words", "sentences"]);

/** "Jump to a word": which key to hold while clicking, and which mouse action. */
const JUMP_KEYS = Object.freeze(["off", "alt", "ctrl", "shift", "none"]);
const JUMP_MOUSE = Object.freeze(["click", "double", "middle"]);

/** Line focus width: the widest setting means "the full window". */
const RULER_WIDTH_MIN = 200;
const RULER_WIDTH_FULL = 2000;

/** The rewind / forward jump lengths, in seconds. */
const SKIPS = Object.freeze([5, 10, 15, 30]);

/** Colours for the line focus darkness, as "r, g, b". */
const RULER_COLORS = Object.freeze({
  black: "20, 20, 20",
  navy: "16, 32, 72",
  sepia: "62, 40, 18",
  green: "18, 52, 38"
});

/** The page modes. "full" is not one of them: it opens a reading tab instead. */
const MODES = Object.freeze(["basic", "extra"]);

const SIZE_MIN = 16;
const SIZE_MAX = 32;
const SIZE_STEP = 2;

const RATE_MIN = 0.5;
const RATE_MAX = 1.3;
const RATE_STEP = 0.1;

/**
 * Spacing levels. Letter, word and line spacing grow together on purpose:
 * wider letters without wider words made reading slower in a study with
 * 128 children (Galliussi et al., 2020).
 */
const SPACINGS = Object.freeze({
  wide:    { letter: "0.06em", word: "0.16em", line: "1.8" },
  wider:   { letter: "0.12em", word: "0.32em", line: "2.1" },
  widest:  { letter: "0.18em", word: "0.48em", line: "2.4" }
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
  "leftAlign", "calm", "reader", "highlight", "highlightWord", "follow", "paraButtons", "autoplay", "playerMin",
  "ruler", "rulerSnap", "pictures", "checkTyping"
]);

/** A number kept between min and max, rounded to steps of `step` (and to 2 decimals). */
function stepped(value, min, max, step) {
  const v = Math.min(max, Math.max(min, Math.round(value / step) * step));
  return Math.round(v * 100) / 100;
}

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
  if (FIRST_MODES.includes(raw.firstLetters)) s.firstLetters = raw.firstLetters;
  if (SKIPS.includes(raw.skip)) s.skip = raw.skip;
  if (isNumber(raw.playerRight)) s.playerRight = stepped(raw.playerRight, 0, 4000, 1);
  if (isNumber(raw.playerBottom)) s.playerBottom = stepped(raw.playerBottom, 0, 4000, 1);
  if (JUMP_KEYS.includes(raw.jumpKey)) s.jumpKey = raw.jumpKey;
  if (JUMP_MOUSE.includes(raw.jumpMouse)) s.jumpMouse = raw.jumpMouse;
  if (isNumber(raw.rulerDark)) s.rulerDark = stepped(raw.rulerDark, 0, 0.95, 0.05);
  if (isNumber(raw.rulerBright)) s.rulerBright = stepped(raw.rulerBright, 0, 0.5, 0.05);
  if (isNumber(raw.rulerLines)) s.rulerLines = stepped(raw.rulerLines, 1, 5, 1);
  if (isNumber(raw.rulerWidth)) {
    // Version 3.1 saved a share of the window (0.3 to 1): 1 was the full window,
    // a smaller share becomes px of a 1280 px window.
    const px = raw.rulerWidth > 1 ? raw.rulerWidth : raw.rulerWidth >= 1 ? RULER_WIDTH_FULL : raw.rulerWidth * 1280;
    s.rulerWidth = stepped(px, RULER_WIDTH_MIN, RULER_WIDTH_FULL, 20);
  }
  if (isNumber(raw.rulerAbove)) s.rulerAbove = stepped(raw.rulerAbove, -10, 40, 1);
  if (isNumber(raw.rulerBelow)) s.rulerBelow = stepped(raw.rulerBelow, -10, 40, 1);
  if (Object.hasOwn(RULER_COLORS, raw.rulerColor)) s.rulerColor = raw.rulerColor;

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

/**
 * How the line focus looks. The band covers the chosen number of text lines,
 * each line with its own space: up to halfway to the line above and halfway
 * to the line below, so it never reaches the next line's letters. `above`
 * and `below` add (or take away) px at the top and the bottom (rulerBox). `pitch` and `letters` are a guess of the
 * line spacing and the letters' height, for when there is no real line to
 * measure (the band on the mouse, with Snap off). `shade` is the colour of the
 * darkness, `bright` a CSS brightness() value (1 = unchanged), `width` px
 * (Infinity = the full window).
 */
function rulerStyle(settings) {
  const s = normalizeSettings(settings);
  const size = s.on && s.bigText ? s.size : 18;
  const line = s.on && s.spaced ? parseFloat(SPACINGS[s.spacing].line) : 1.5;
  const pitch = size * line;
  const letters = Math.min(pitch, size * 1.2);
  const look = {
    lines: s.rulerLines,
    above: s.rulerAbove,
    below: s.rulerBelow,
    pitch,
    letters,
    shade: `rgba(${RULER_COLORS[s.rulerColor]}, ${s.rulerDark})`,
    bright: Math.round((1 + s.rulerBright) * 100) / 100,
    width: s.rulerWidth >= RULER_WIDTH_FULL ? Infinity : s.rulerWidth,
    snap: s.rulerSnap
  };
  look.band = rulerBox({ top: 0, height: letters, pitch }, look).height;
  return look;
}

/**
 * The band over text lines: `line` is the first line's letters ({ top, height }
 * on screen) and the distance from one line to the next (`pitch`). A line's
 * own space is its letters plus half the gap to each neighbour, so lines'
 * spaces meet halfway and one line's band ends where the next line's begins.
 * Returns { top, height } in px, never less than 4 px tall.
 */
function rulerBox(line, look) {
  const halfGap = Math.max(0, line.pitch - line.height) / 2;
  const height = look.lines * Math.max(line.pitch, line.height) + look.above + look.below;
  return { top: Math.round(line.top - halfGap - look.above), height: Math.max(4, Math.round(height)) };
}

/** "Full" or "640 px": the line focus width as the settings show it. */
function rulerWidthLabel(px) {
  return px >= RULER_WIDTH_FULL ? "Full" : px + " px";
}

/** Does a mouse event match the "jump to a word" setting? */
function isJumpEvent(event, settings) {
  const key = settings.jumpKey;
  if (key === "off") return false;
  const held = { alt: event.altKey, ctrl: event.ctrlKey || event.metaKey, shift: event.shiftKey };
  if (key === "none" ? (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) : !held[key]) return false;
  if (settings.jumpMouse === "middle") return event.type === "auxclick" && event.button === 1;
  if (event.button !== 0) return false;
  return settings.jumpMouse === "double" ? event.type === "dblclick" : event.type === "click";
}
