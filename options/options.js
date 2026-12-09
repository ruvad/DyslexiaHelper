// Dyslexia Helper: the settings page.
// Few words and a symbol for every setting. A group shows only its main
// switch until that switch is on; settings people change less sit under "More".
// The page is built from GROUPS below: to add a setting, add one line there.
// Saving works like the popup: every open page hears the change at once.

let settings = normalizeSettings(undefined);
const $ = (id) => document.getElementById(id);
const updaters = [];   // each makes one control match `settings`
const painters = [];   // each draws one sample with some settings (saved, or being tried on a slider)

// ---------------------------------------------------------------- symbols

/** 24×24 symbols: `line` is drawn with a 2px pen, `solid` is filled. */
const SYMBOLS = {
  book: { line: "M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5v13" },
  layers: { line: "M12 4 3 8.5l9 4.5 9-4.5zM3 13l9 4.5 9-4.5" },
  size: { line: "M3 19 8 5l5 14M4.8 14h6.4M15 19l3-8 3 8M16 16.5h4" },
  spacing: { line: "M4 12h16M7 8.5 3.5 12 7 15.5M17 8.5l3.5 3.5-3.5 3.5" },
  first: { line: "M3 18 7 6l4 12M4.3 14h5.4M14 18h7M14 13h7M14 8h4" },
  drop: { line: "M12 3.5s6 6.3 6 10.5a6 6 0 0 1-12 0c0-4.2 6-10.5 6-10.5z" },
  font: { line: "M5 7V5h14v2M12 5v14M9 19h6" },
  short: { line: "M4 6h11M4 10h11M4 14h11M4 18h7M19 4v16" },
  upright: { line: "M9 5h6M9 19h6M12 5v14" },
  left: { line: "M4 6h16M4 10h10M4 14h16M4 18h10" },
  wave: { line: "M3 10c3-3 6-3 9 0s6 3 9 0M3 15c3-3 6-3 9 0s6 3 9 0" },
  speaker: { line: "M4 9.5h3.5L12 6v12l-4.5-3.5H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" },
  gauge: { line: "M4.5 17a7.5 7.5 0 1 1 15 0M12 17l3.5-4.5" },
  loop: { line: "M20 12a8 8 0 0 1-14 5.3M4 12a8 8 0 0 1 14-5.3M18 3v3.7h-3.7M6 21v-3.7h3.7" },
  person: { line: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M17 8.5a3 3 0 0 1 0 5M19.5 6a6.5 6.5 0 0 1 0 10" },
  para: { line: "M3 6h10M3 10h10M3 14h10M3 18h7", solid: "M16 9v7l5-3.5z" },
  marker: { line: "M3 8h18v8H3zM6.5 12h11" },
  down: { line: "M12 4v15M6.5 13.5 12 19l5.5-5.5" },
  band: { line: "M3 4.5h18M3 19.5h18M3 9.5h18v5H3z" },
  height: { line: "M12 3v18M8.5 6.5 12 3l3.5 3.5M8.5 17.5 12 21l3.5-3.5M3 12h4M17 12h4" },
  width: { line: "M3 12h18M6.5 8.5 3 12l3.5 3.5M17.5 8.5 21 12l-3.5 3.5M12 3v4M12 17v4" },
  above: { line: "M4 20h16M4 15h16M12 11V3M8.5 6.5 12 3l3.5 3.5" },
  below: { line: "M4 4h16M4 9h16M12 13v8M8.5 17.5 12 21l3.5-3.5" },
  word: { line: "M3 5.5h18M3 18.5h18M7.5 9h9v6h-9z" },
  pointer: { line: "M6 3l5 16 2.5-6.5L20 10z" },
  mouse: { line: "M12 3a6 6 0 0 0-6 6v6a6 6 0 0 0 12 0V9a6 6 0 0 0-6-6zM12 6.5v3.5" },
  magnet: { line: "M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4ZM6 8h4M14 8h4" },
  moon: { line: "M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z" },
  sun: { line: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" },
  palette: { line: "M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-.9-.6-1.4-.6-2.3 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3zM7.5 12h.01M9.5 7.8h.01M14.5 7.3h.01" },
  pencil: { line: "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3" },
  keyboard: { line: "M3 6.5h18v11H3zM7 10h.01M10.5 10h.01M14 10h.01M17.5 10h.01M7.5 14h9" },
  rewind: { line: "M12 6A7 7 0 1 1 5.94 9.5", solid: "M8.5 6 13 2.6v6.8z" },
  forward: { line: "M12 6A7 7 0 1 0 18.06 9.5", solid: "M15.5 6 11 2.6v6.8z" },
  play: { solid: "M8 5v14l11-7z" },
  watch: { line: "M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2.5 2M10 2.5h4" },
  chart: { line: "M4 20V11M10 20V5M16 20v-6M3 20h18" },
  headphones: { line: "M4 16v-4a8 8 0 0 1 16 0v4M4 15h3v5H4zM17 15h3v5h-3z" },
  reset: { line: "M4 12a8 8 0 1 0 2.4-5.7M4 4.5V9h4.5" },
  help: { line: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01" }
};

function symbol(name, className = "sym") {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  if (className) svg.setAttribute("class", className);
  const shape = SYMBOLS[name];
  for (const [part, cls] of [["line", ""], ["solid", "solid"]]) {
    if (!shape[part]) continue;
    const path = document.createElementNS(NS, "path");
    path.setAttribute("d", shape[part]);
    if (cls) path.setAttribute("class", cls);
    svg.append(path);
  }
  return svg;
}

// ---------------------------------------------------------------- what is on the page

const percent = (v) => Math.round(v * 100) + "%";

const GROUPS = [
  {
    id: "page", symbol: "book", title: "Page",
    main: { key: "on", symbol: "book", name: "Easy read", desc: "Calmer, clearer pages" },
    items: [
      { key: "mode", type: "choice", symbol: "layers", name: "Mode", desc: "Restyle, or also tidy",
        options: [["basic", "Basic"], ["extra", "Extra"]] },
      { key: "size", toggle: "bigText", type: "range", symbol: "size", name: "Text size", desc: "Bigger letters",
        min: SIZE_MIN, max: SIZE_MAX, step: SIZE_STEP, show: (v) => v + " px" },
      { key: "spacing", toggle: "spaced", type: "choice", symbol: "spacing", name: "Spacing", desc: "Room between letters",
        options: [["wide", "Wide"], ["wider", "Wider"], ["widest", "Widest"]] },
      { key: "firstLetters", type: "choice", symbol: "first", name: "First letters", desc: "Colour where words start",
        options: [["off", "Off"], ["words", "Words"], ["sentences", "Sentences"]] },
      { key: "tint", toggle: "tintOn", type: "dots", symbol: "drop", name: "Background", desc: "Soft colour",
        options: Object.keys(TINTS).map((k) => [k, TINTS[k].bg, k[0].toUpperCase() + k.slice(1)]) }
    ],
    sample: pageSample,
    more: [
      { key: "font", toggle: "fontOn", type: "choice", symbol: "font", name: "Font", desc: "Clear letters",
        options: [["verdana", "Verdana"], ["arial", "Arial"], ["comic", "Comic Sans"], ["opendyslexic", "OpenDyslexic"]] },
      { key: "shortLines", type: "switch", symbol: "short", name: "Short lines", desc: "About 60 letters" },
      { key: "noItalics", type: "switch", symbol: "upright", name: "No italics", desc: "Upright bold instead" },
      { key: "leftAlign", type: "switch", symbol: "left", name: "Left align", desc: "Even word gaps" },
      { key: "calm", type: "switch", symbol: "wave", name: "Calm", desc: "Stop animations" }
    ]
  },
  {
    id: "voice", symbol: "speaker", title: "Voice",
    main: { key: "reader", symbol: "speaker", name: "Read aloud", desc: "Player on every page" },
    items: [
      { key: "rate", type: "range", symbol: "gauge", name: "Speed", desc: "How fast",
        min: RATE_MIN, max: RATE_MAX, step: RATE_STEP, show: rateLabel },
      { key: "autoplay", type: "switch", symbol: "loop", name: "Autoplay", desc: "Next part plays" },
      { key: "follow", type: "switch", symbol: "down", name: "Follow", desc: "Scroll gently along" }
    ],
    more: [
      { key: "highlightWord", type: "switch", symbol: "word", name: "Word", desc: "Mark the word said" },
      { type: "voices", symbol: "person", name: "Voices", desc: "One per language" },
      { key: "paraButtons", type: "switch", symbol: "para", name: "▶ by paragraphs", desc: "Start anywhere" },
      { key: "highlight", type: "switch", symbol: "marker", name: "Highlight", desc: "Show the sentence" }
    ]
  },
  {
    id: "focus", symbol: "band", title: "Focus",
    main: { key: "ruler", symbol: "band", name: "Line focus", desc: "One bright line" },
    items: [
      { key: "rulerLines", type: "range", symbol: "height", name: "Lines", desc: "Band height",
        min: 1, max: 5, step: 1, show: (v) => String(v) },
      { key: "rulerWidth", type: "range", symbol: "width", name: "Width", desc: "Band length",
        min: RULER_WIDTH_MIN, max: RULER_WIDTH_FULL, step: 20, show: rulerWidthLabel },
      { key: "rulerDark", type: "range", symbol: "moon", name: "Shade", desc: "Page outside the band",
        min: 0, max: 0.95, step: 0.05, show: percent },
      { key: "rulerSnap", type: "switch", symbol: "magnet", name: "Snap", desc: "To the nearest line" }
    ],
    more: [
      { key: "rulerAbove", type: "range", symbol: "above", name: "Above", desc: "Room over the line",
        min: -10, max: 40, step: 1, show: (v) => (v > 0 ? "+" : "") + v + " px" },
      { key: "rulerBelow", type: "range", symbol: "below", name: "Below", desc: "Room under the line",
        min: -10, max: 40, step: 1, show: (v) => (v > 0 ? "+" : "") + v + " px" },
      { key: "rulerBright", type: "range", symbol: "sun", name: "Brightness", desc: "Inside the band",
        min: 0, max: 0.5, step: 0.05, show: (v) => "+" + percent(v) },
      { key: "rulerColor", type: "dots", symbol: "palette", name: "Colour", desc: "Of the shade",
        options: Object.keys(RULER_COLORS).map((k) => [k, `rgb(${RULER_COLORS[k]})`, k[0].toUpperCase() + k.slice(1)]) }
    ],
    sample: focusSample
  },
  {
    id: "typing", symbol: "pencil", title: "Typing",
    main: { key: "checkTyping", symbol: "pencil", name: "Typing check", desc: "Spelling tips while typing" },
    items: []
  },
  { id: "keys", symbol: "keyboard", title: "Keys", custom: keysPart },
  { id: "speed", symbol: "chart", title: "Progress", custom: speedPart },
  { id: "help", symbol: "help", title: "Help", custom: helpPart }
];

// ---------------------------------------------------------------- building

let uid = 0;
const newId = (prefix) => `${prefix}-${++uid}`;

/** A row: symbol · name and a few words · the control. */
function tile(item, main = false) {
  const row = document.createElement("div");
  row.className = main ? "tile main" : "tile";
  const label = document.createElement("div");
  label.className = "label";
  const name = document.createElement("span");
  name.className = "name";
  name.id = newId("n");
  name.textContent = item.name;
  const desc = document.createElement("span");
  desc.className = "desc";
  desc.id = newId("d");
  desc.textContent = item.desc;
  label.append(name, desc);
  const ctl = document.createElement("div");
  ctl.className = "ctl";
  row.append(symbol(item.symbol), label, ctl);
  return { row, ctl, nameId: name.id, descId: desc.id };
}

function switchFor(key, t) {
  const sw = document.createElement("button");
  sw.type = "button";
  sw.className = "switch";
  sw.setAttribute("role", "switch");
  sw.setAttribute("aria-labelledby", t.nameId);
  sw.setAttribute("aria-describedby", t.descId);
  sw.dataset.key = key;
  sw.addEventListener("click", () => save({ [key]: !settings[key] }));
  updaters.push(() => sw.setAttribute("aria-checked", String(!!settings[key])));
  return sw;
}

function rangeFor(item, t) {
  const box = document.createElement("div");
  box.className = "range";
  const input = document.createElement("input");
  input.type = "range";
  input.min = String(item.min);
  input.max = String(item.max);
  input.step = String(item.step);
  input.dataset.key = item.key;
  input.setAttribute("aria-labelledby", t.nameId);
  const out = document.createElement("output");
  const show = (v) => {
    out.textContent = item.show(v);
    input.setAttribute("aria-valuetext", item.show(v));
  };
  // While you drag: the number and the samples change. When you let go: it is saved.
  input.addEventListener("input", () => {
    show(Number(input.value));
    paint({ ...settings, [item.key]: Number(input.value) });
  });
  input.addEventListener("change", () => save({ [item.key]: Number(input.value) }));
  updaters.push(() => {
    if (document.activeElement !== input) input.value = String(settings[item.key]);
    show(Number(input.value));
  });
  box.append(input, out);
  return box;
}

function choiceFor(item, t, dots = false) {
  const box = document.createElement("div");
  box.className = dots ? "dots" : "seg";
  box.setAttribute("role", "radiogroup");
  box.setAttribute("aria-labelledby", t.nameId);
  const name = newId("r");
  for (const [value, colourOrText, text] of item.options) {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "radio";
    input.name = name;
    input.value = String(value);
    input.dataset.key = item.key;
    input.addEventListener("change", () => save({ [item.key]: value }));
    label.append(input);
    if (dots) {
      label.title = text;
      input.setAttribute("aria-label", text);
      const dot = document.createElement("span");
      dot.className = "dot";
      dot.style.background = colourOrText;
      label.append(dot);
    } else {
      const span = document.createElement("span");
      span.textContent = colourOrText;
      label.append(span);
    }
    box.append(label);
    updaters.push(() => { input.checked = settings[item.key] === value; });
  }
  return box;
}

function buildItem(item, main = false) {
  const t = tile(item, main);
  if (item.type === "switch") {
    t.ctl.append(switchFor(item.key, t));
    return t.row;
  }
  const control = item.type === "range" ? rangeFor(item, t)
    : item.type === "choice" ? choiceFor(item, t)
    : item.type === "dots" ? choiceFor(item, t, true)
    : voicesFor(t);
  if (item.toggle || item.type === "voices") {
    // A part with its own switch: the switch on the right, its control underneath while it is on.
    const below = document.createElement("div");
    below.className = "below";
    below.append(control);
    t.row.append(below);
    if (item.toggle) {
      t.ctl.append(switchFor(item.toggle, t));
      updaters.push(() => { below.hidden = !settings[item.toggle]; });
    }
  } else {
    t.ctl.append(control);
  }
  return t.row;
}

function buildGroup(group) {
  const section = document.createElement("section");
  section.className = "group";
  section.id = "g-" + group.id;
  const title = document.createElement("h2");
  title.id = newId("h");
  title.append(symbol(group.symbol, ""), document.createTextNode(group.title));
  section.setAttribute("aria-labelledby", title.id);
  section.append(title);
  if (group.main) section.append(buildItem({ ...group.main, type: "switch" }, true));

  const items = document.createElement("div");
  items.className = "items";
  for (const item of group.items || []) items.append(buildItem(item));
  if (group.sample) items.append(group.sample());
  if (group.more && group.more.length) {
    const more = document.createElement("details");
    more.className = "more";
    const summary = document.createElement("summary");
    summary.textContent = "More";
    more.append(summary, ...group.more.map((item) => buildItem(item)));
    items.append(more);
  }
  if (group.custom) items.append(group.custom());
  if (group.main) updaters.push(() => { items.hidden = !settings[group.main.key]; });
  section.append(items);
  return section;
}

/** A button with a symbol. */
function action(text, sym, onClick, solid = false) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = solid ? "button solid" : "button";
  b.append(symbol(sym, ""), document.createTextNode(text));
  b.addEventListener("click", onClick);
  return b;
}

// ---------------------------------------------------------------- samples

function pageSample() {
  const p = document.createElement("p");
  p.className = "sample";
  p.setAttribute("aria-hidden", "true");
  const text = "Reading is easier when letters have room. Short lines help your eyes find the next one.";
  painters.push((s) => {
    const { vars } = easyReadStyle({ ...s, on: true });
    for (const name of STYLE_VARS) p.style.removeProperty(name);
    for (const [name, value] of Object.entries(vars)) p.style.setProperty(name, value);
    p.toggleAttribute("data-light", s.tintOn && s.tint === "dark");
    const parts = [];
    let last = 0;
    for (const at of firstLetterOffsets(text, s.firstLetters)) {
      parts.push(text.slice(last, at));
      const letter = document.createElement("span");
      letter.className = "first";
      letter.textContent = text[at];
      parts.push(letter);
      last = at + 1;
    }
    parts.push(text.slice(last));
    p.replaceChildren(...parts);
  });
  return p;
}

function focusSample() {
  const box = document.createElement("div");
  box.className = "focus-sample";
  box.setAttribute("aria-hidden", "true");
  const lines = ["Line focus keeps your eyes on one", "line at a time. The rest of the", "page goes darker, so it is easier", "to keep your place while you read", "a long article or a story."].map((line) => {
    const p = document.createElement("p");
    p.textContent = line;
    box.append(p);
    return p;
  });
  const [above, band, below] = ["shade above", "band", "shade below"].map((cls) => {
    const div = document.createElement("div");
    div.className = cls;
    box.append(div);
    return div;
  });
  const PITCH = 26;   // the sample's line height (options.css)
  painters.push((s) => {
    const look = rulerStyle({ ...s, on: false });
    // The letters of the second line, measured like the real band measures a page
    // (a guess until the sample is on screen).
    let letters = { top: 10 + PITCH + 3.5, height: 19 };
    if (box.isConnected) {
      const range = document.createRange();
      range.selectNodeContents(lines[1]);
      const rect = range.getClientRects()[0];
      const outer = box.getBoundingClientRect();
      if (rect && rect.height) letters = { top: rect.top - outer.top, height: rect.height };
    }
    const area = rulerBox({ ...letters, pitch: PITCH }, look);
    const top = Math.max(0, area.top);
    above.style.height = top + "px";
    band.style.top = top + "px";
    band.style.height = area.height + "px";
    below.style.top = top + area.height + "px";
    // Width in real px: the same length as on a page, centred in the sample.
    const room = box.clientWidth || 600;
    const full = !(look.width < room);
    band.style.left = full ? "0px" : Math.round((room - look.width) / 2) + "px";
    band.style.right = "auto";
    band.style.width = full ? room + "px" : look.width + "px";
    band.style.boxShadow = full ? "none" : `0 0 0 100vmax ${look.shade}`;
    band.style.clipPath = full ? "none" : "inset(0 -100vmax)";
    above.style.background = below.style.background = look.shade;
    band.style.backdropFilter = look.bright > 1 ? `brightness(${look.bright})` : "none";
  });
  requestAnimationFrame(() => paint(settings));   // measure again once the sample is on screen
  return box;
}

// ---------------------------------------------------------------- voices (like the popup)

const voiceList = () => (window.speechSynthesis ? speechSynthesis.getVoices() : []);

function voicesFor(t) {
  const box = document.createElement("div");
  box.className = "voices";
  const lang = document.createElement("select");
  lang.setAttribute("aria-label", "Language");
  const voice = document.createElement("select");
  voice.setAttribute("aria-label", "Voice");
  voice.setAttribute("aria-describedby", t.descId);

  const showVoice = () => {
    const voices = groupVoices(voiceList()).get(lang.value) || [];
    const auto = voices[0];
    voice.replaceChildren(new Option(auto ? `Automatic: ${voiceLabel(auto)}` : "Automatic", ""));
    for (const v of voices) voice.append(new Option(voiceLabel(v), v.voiceURI));
    const chosen = settings.voices[lang.value];
    voice.value = chosen && voices.some((v) => v.voiceURI === chosen) ? chosen : "";
  };
  const fill = () => {
    const groups = groupVoices(voiceList());
    const current = lang.value || (groups.has("en") ? "en" : [...groups.keys()][0] || "en");
    const order = [...groups.keys()].sort((a, b) => {
      const rank = (code) => (code === "en" ? 0 : code === "ru" ? 1 : 2);
      return rank(a) - rank(b) || languageName(a).localeCompare(languageName(b));
    });
    lang.replaceChildren(...order.map((code) => new Option(`${languageName(code)} (${groups.get(code).length})`, code)));
    if (!order.length) lang.append(new Option("No voices on this computer", ""));
    lang.value = order.includes(current) ? current : order[0] || "";
    showVoice();
  };
  lang.addEventListener("change", showVoice);
  voice.addEventListener("change", () => {
    const voices = { ...settings.voices };
    if (voice.value) voices[lang.value] = voice.value;
    else delete voices[lang.value];
    save({ voices });
  });
  const test = action("Test", "play", () => {
    if (!window.speechSynthesis) return;
    const code = lang.value || "en";
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(VOICE_SAMPLES[code] || VOICE_SAMPLES.en);
    utterance.lang = code;
    utterance.rate = settings.rate;
    const chosen = pickVoice(voiceList(), settings, code);
    if (chosen) utterance.voice = chosen;
    speechSynthesis.speak(utterance);
  });
  if (window.speechSynthesis) speechSynthesis.addEventListener("voiceschanged", fill);
  updaters.push(showVoice);
  fill();
  box.append(lang, voice, test);
  return box;
}

// ---------------------------------------------------------------- keys

const KEYS = [["dh-back", "rewind", "Back", "Jump back"], ["dh-play", "play", "Play / pause", "Start or stop"], ["dh-forward", "forward", "Forward", "Jump ahead"],
  ["dh-ruler", "band", "Line focus", "On or off"], ["dh-reader", "speaker", "Read aloud", "On or off"]];

/** "Ctrl+Shift+7" as three key caps. */
function keyCaps(shortcut) {
  const span = document.createElement("span");
  if (!shortcut) {
    span.className = "unset";
    span.textContent = "Not set";
    return span;
  }
  shortcut.split("+").forEach((key, i) => {
    if (i) span.append("+");
    const kbd = document.createElement("kbd");
    kbd.textContent = key;
    span.append(kbd);
  });
  return span;
}

function keysPart() {
  const box = document.createElement("div");
  const caps = new Map();
  const keyRow = ([command, sym, name, desc]) => {
    const t = tile({ symbol: sym, name, desc });
    const holder = document.createElement("span");
    holder.append(keyCaps(""));
    t.ctl.append(holder);
    caps.set(command, holder);
    return t.row;
  };
  // In view: the three reading keys, the jump length and "jump to a word".
  // Under More: the two on/off keys and which click jumps to a word.
  for (const key of KEYS.slice(0, 3)) box.append(keyRow(key));
  box.append(buildItem({ key: "skip", type: "choice", symbol: "watch", name: "Jump", desc: "Seconds back or ahead",
    options: SKIPS.map((s) => [s, s + " s"]) }));
  // Jump to a word: hold a key and click a word while it reads.
  box.append(buildItem({ key: "jumpKey", type: "choice", symbol: "pointer", name: "To a word", desc: "Hold, click a word",
    options: [["alt", "Alt"], ["ctrl", "Ctrl"], ["shift", "Shift"], ["none", "No key"], ["off", "Off"]] }));
  const more = document.createElement("details");
  more.className = "more";
  const summary = document.createElement("summary");
  summary.textContent = "More";
  const mouse = buildItem({ key: "jumpMouse", type: "choice", symbol: "mouse", name: "Click", desc: "Which click",
    options: [["click", "Click"], ["double", "Double"], ["middle", "Middle"]] });
  updaters.push(() => { mouse.hidden = settings.jumpKey === "off"; });
  more.append(summary, mouse, ...KEYS.slice(3).map(keyRow));
  box.append(more);
  const buttons = document.createElement("div");
  buttons.className = "row-buttons";
  buttons.append(action("Change keys", "keyboard", () => chrome.tabs.create({ url: "chrome://extensions/shortcuts" })));
  const note = document.createElement("p");
  note.className = "desc";
  note.textContent = "Back, play and forward work in any app. The first time, click the page once.";
  buttons.append(note);
  box.append(buttons);

  const showKeys = async () => {
    if (!chrome.commands || !chrome.commands.getAll) return;
    for (const c of await chrome.commands.getAll()) {
      if (caps.has(c.name)) caps.get(c.name).replaceChildren(keyCaps(c.shortcut));
    }
  };
  showKeys();
  window.addEventListener("focus", showKeys);   // back from chrome://extensions/shortcuts: show the new keys
  return box;
}

// ---------------------------------------------------------------- progress (speed test history)

const shortDate = (time) => new Date(time).toLocaleDateString("en-CA", { month: "short", day: "numeric" });

/** The last result as a number, with a small trend line of up to 12 results. */
function speedPart() {
  const box = document.createElement("div");
  const test = action("Take the test", "watch", () => chrome.tabs.create({ url: chrome.runtime.getURL("test/speed-test.html") }), true);
  const buttons = document.createElement("div");
  buttons.className = "row-buttons";
  buttons.append(test);

  chrome.storage.local.get(["speedHistory", "speedTest"]).then(({ speedHistory, speedTest }) => {
    let history = Array.isArray(speedHistory) ? speedHistory.filter((r) => r && r.bestWpm > 0) : [];
    if (!history.length && speedTest && speedTest.bestWpm > 0) history = [speedTest];   // saved before version 3
    if (!history.length) {
      const empty = document.createElement("p");
      empty.className = "empty";
      empty.textContent = "No tests yet. Five minutes finds the look you read fastest with.";
      box.prepend(empty);
      return;
    }
    box.prepend(statTile(history), resultsTable(history));
  });
  box.append(buttons);
  return box;
}

function statTile(history) {
  const last = history[history.length - 1];
  const stat = document.createElement("div");
  stat.className = "stat";
  const left = document.createElement("div");
  const label = document.createElement("div");
  label.className = "name";
  label.textContent = "Reading speed";
  const value = document.createElement("div");
  value.className = "value";
  value.append(String(last.bestWpm));
  const unit = document.createElement("span");
  unit.className = "unit";
  unit.textContent = " words a minute";
  value.append(unit);
  const delta = document.createElement("div");
  delta.className = "delta";
  if (history.length > 1) {
    const change = last.bestWpm - history[0].bestWpm;
    delta.textContent = `${change >= 0 ? "▲" : "▼"} ${Math.abs(change)} since ${shortDate(history[0].date)}`;
  } else {
    delta.textContent = `${shortDate(last.date)} · ${LOOKS[last.best] || last.best}`;
  }
  left.append(label, value, delta);
  stat.append(left);
  if (history.length > 1) stat.append(sparkline(history.slice(-12)));
  return stat;
}

/** A quiet grey line, the newest result as a teal dot; hover any point for its numbers. */
function sparkline(points) {
  const NS = "http://www.w3.org/2000/svg";
  const W = 320, H = 64, PAD = 8;
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("class", "spark");
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", `Reading speed over the last ${points.length} tests, from ${points[0].bestWpm} to ${points[points.length - 1].bestWpm} words a minute`);
  const values = points.map((p) => p.bestWpm);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const span = high - low || 1;
  const x = (i) => PAD + (i * (W - 2 * PAD)) / (points.length - 1);
  const y = (v) => H - PAD - ((v - low) * (H - 2 * PAD)) / span;
  const make = (tag, attrs) => {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    svg.append(el);
    return el;
  };
  make("line", { class: "grid", x1: PAD, x2: W - PAD, y1: H - PAD, y2: H - PAD });
  make("polyline", { class: "trend", fill: "none", points: points.map((p, i) => `${x(i)},${y(p.bestWpm)}`).join(" ") });
  points.forEach((p, i) => {
    const newest = i === points.length - 1;
    make("circle", { class: newest ? "dot" : "old", cx: x(i), cy: y(p.bestWpm), r: newest ? 5 : 3 });
    const hit = make("circle", { class: "hit", cx: x(i), cy: y(p.bestWpm), r: 12 });
    const title = document.createElementNS(NS, "title");
    title.textContent = `${shortDate(p.date)}: ${p.bestWpm} words a minute (${LOOKS[p.best] || p.best})`;
    hit.append(title);
  });
  return svg;
}

/** The same numbers as a table, for screen readers and for anyone who wants them all. */
function resultsTable(history) {
  const details = document.createElement("details");
  details.className = "more results";
  const summary = document.createElement("summary");
  summary.textContent = "All results";
  const table = document.createElement("table");
  const head = table.createTHead().insertRow();
  for (const text of ["Date", "Fastest look", "Words a minute"]) {
    const th = document.createElement("th");
    th.textContent = text;
    head.append(th);
  }
  const body = table.createTBody();
  for (const r of [...history].reverse()) {
    const row = body.insertRow();
    row.insertCell().textContent = shortDate(r.date);
    row.insertCell().textContent = LOOKS[r.best] || r.best;
    const cell = row.insertCell();
    cell.className = "num";
    cell.textContent = String(r.bestWpm);
  }
  details.append(summary, table);
  return details;
}

// ---------------------------------------------------------------- help

function helpPart() {
  const box = document.createElement("div");
  box.className = "row-buttons";
  const guide = action("Audio guide", "headphones", () => chrome.tabs.create({ url: chrome.runtime.getURL("welcome/welcome.html") }), true);
  let sure = false;
  const reset = action("Reset all", "reset", async () => {
    if (!sure) {
      sure = true;
      reset.lastChild.textContent = "Sure? Reset";
      setTimeout(() => { sure = false; reset.lastChild.textContent = "Reset all"; }, 4000);
      return;
    }
    sure = false;
    reset.lastChild.textContent = "Reset all";
    await save(normalizeSettings(undefined), true);
  });
  box.append(guide, reset);
  return box;
}

// ---------------------------------------------------------------- saving

let savedTimer = 0;

/** Saves a change, e.g. save({ size: 24 }); `whole` replaces everything (reset). */
async function save(change, whole = false) {
  settings = normalizeSettings(whole ? change : { ...settings, ...change });
  render();
  try {
    await chrome.storage.sync.set({ [SETTINGS_KEY]: settings });
    $("saved").textContent = "Saved ✓";
    clearTimeout(savedTimer);
    savedTimer = setTimeout(() => { $("saved").textContent = ""; }, 1500);
  } catch (error) {
    $("saved").textContent = "Not saved: " + error.message;
  }
}

function paint(s) {
  for (const p of painters) p(s);
}

function render() {
  for (const update of updaters) update();
  paint(settings);
}

async function start() {
  $("groups").append(...GROUPS.map(buildGroup));
  const saved = await chrome.storage.sync.get(SETTINGS_KEY);
  settings = normalizeSettings(saved[SETTINGS_KEY]);
  render();
  // Changes made elsewhere (the popup, a page's speed slider) show up here too.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync" || !changes[SETTINGS_KEY]) return;
    settings = normalizeSettings(changes[SETTINGS_KEY].newValue);
    render();
  });
}

start();
