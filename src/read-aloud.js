// Dyslexia Helper: read-aloud inside the page.
//
// A small player (bottom right) reads the selected text. With nothing
// selected, ▶ asks you to click a paragraph and reads from there to the end.
// It speaks ONE SENTENCE AT A TIME (speechSynthesis + splitSentences):
//  - back / forward can jump by sentence,
//  - pause = stop now and later restart the same sentence (Chrome's own
//    pause/resume is unreliable with some voices),
//  - Chrome can cut off very long speech; short pieces avoid that.

/** Elements that hold reading text. The player reads them one by one. */
const TEXT_BLOCKS = "p, li, h1, h2, h3, h4, h5, h6, blockquote, dd, dt, figcaption, td, th, caption, summary, pre";
/** Parts of a page that are not the article. "Read from here" skips them. */
const NOT_ARTICLE = "nav, aside, footer, [role='navigation'], [role='complementary'], [aria-hidden='true'], [data-dh-skip]";
/** Never read these, and never read our own player, ruler, buttons or bubble. */
const NEVER_READ = "script, style, noscript, template, dyslexia-helper-player, dyslexia-helper-ruler, dyslexia-helper-para, dyslexia-helper-spell";

const reader = {
  settings: { ...DEFAULT_SETTINGS },
  sentences: [],     // [{ text, range }]: what is being read
  index: 0,          // which sentence is next / being spoken
  playing: false,
  picking: false,    // waiting for the user to click a paragraph
  generation: 0,     // +1 on every stop/restart; an old sentence that ends late sees a different number and does nothing
  utterance: null,   // kept here so Chrome can't throw it away mid-sentence
  ui: null           // { host, play, rate, hint }
};

// ---------------------------------------------------------------- the text

/** The text nodes under `root` (optionally only the part inside `range`). */
function textPieces(root, range = null) {
  const pieces = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent || parent.closest(NEVER_READ)) return NodeFilter.FILTER_REJECT;
      if (range && !range.intersectsNode(node)) return NodeFilter.FILTER_REJECT;
      if (parent.checkVisibility && !parent.checkVisibility()) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    }
  });
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    let start = 0;
    let end = node.data.length;
    if (range && node === range.startContainer) start = range.startOffset;
    if (range && node === range.endContainer) end = range.endOffset;
    if (end > start) pieces.push({ node, start, end });
  }
  return pieces;
}

/** Turns text pieces into sentences, each with a Range that covers it on the page. */
function sentencesFrom(pieces) {
  const lengths = pieces.map((p) => p.end - p.start);
  const joined = pieces.map((p) => p.node.data.slice(p.start, p.end)).join("");
  const result = [];
  for (const span of sentenceSpans(joined)) {
    if (!speakable(span.text)) continue;   // e.g. a lonely "[1]"
    const a = locate(lengths, span.start);
    const b = locate(lengths, span.end, true);
    if (!a || !b) continue;
    const range = document.createRange();
    range.setStart(pieces[a.index].node, pieces[a.index].start + a.offset);
    range.setEnd(pieces[b.index].node, pieces[b.index].start + b.offset);
    result.push({ text: span.text, range });
  }
  return result;
}

/** The biggest reading block around an element (a whole list item, not just a word in it). */
function outerBlock(element) {
  let block = element.closest(TEXT_BLOCKS);
  while (block && block.parentElement && block.parentElement.closest(TEXT_BLOCKS)) {
    block = block.parentElement.closest(TEXT_BLOCKS);
  }
  return block;
}

/** The start block, then every reading block after it in the article. */
function blocksFrom(start) {
  const area = start.closest("article, main, [role='main']") || document.body;
  const blocks = [start];
  for (const el of area.querySelectorAll(TEXT_BLOCKS)) {
    const outer = el.parentElement && el.parentElement.closest(TEXT_BLOCKS);
    if (outer && area.contains(outer)) continue;              // inside another block: read with it
    if (el === start || start.contains(el)) continue;
    if (!(start.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
    if (el.closest(NOT_ARTICLE) || el.closest(NEVER_READ)) continue;
    if (el.checkVisibility && !el.checkVisibility()) continue;
    blocks.push(el);
  }
  return blocks;
}

/** The first reading block of the article, for "start from the top". */
function firstBlock() {
  const area = document.querySelector("article, main, [role='main']") || document.body;
  for (const el of area.querySelectorAll(TEXT_BLOCKS)) {
    if (el.closest(NOT_ARTICLE) || el.closest(NEVER_READ)) continue;
    if (el.checkVisibility && !el.checkVisibility()) continue;
    if (speakable(el.textContent || "")) return outerBlock(el);
  }
  return null;
}

/** Sentences of a selection. Each paragraph is split on its own, so two
    paragraphs never melt into one sentence. */
function sentencesOfSelection(range) {
  let root = range.commonAncestorContainer;
  if (root.nodeType !== Node.ELEMENT_NODE) root = root.parentElement;
  const groups = [];
  let lastBlock;
  for (const piece of textPieces(root, range)) {
    const block = piece.node.parentElement.closest(TEXT_BLOCKS) || piece.node.parentElement;
    if (block !== lastBlock) groups.push([]);
    groups[groups.length - 1].push(piece);
    lastBlock = block;
  }
  return groups.flatMap(sentencesFrom);
}

// ---------------------------------------------------------------- speaking

/** The voice for a language: the reader's choice for it, else the best one (reading.js). */
function voiceFor(lang) {
  if (!window.speechSynthesis) return null;
  return pickVoice(speechSynthesis.getVoices(), reader.settings, lang);
}

/** Speaks sentence number reader.index, then moves on by itself. */
function speakCurrent() {
  const sentence = reader.sentences[reader.index];
  if (!sentence) return finish();

  const generation = ++reader.generation;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(speakable(sentence.text));
  utterance.rate = reader.settings.rate;
  // Each sentence's own alphabet picks its language, so a Russian sentence on an
  // English page gets a Russian voice.
  const lang = sentenceLang(sentence.text, document.documentElement.lang);
  utterance.lang = lang;
  const voice = voiceFor(lang);
  if (voice) utterance.voice = voice;

  utterance.onend = () => {
    if (generation !== reader.generation) return;   // stopped or restarted meanwhile
    reader.index += 1;
    speakCurrent();
  };
  utterance.onerror = (event) => {
    if (generation !== reader.generation) return;
    if (event.error === "interrupted" || event.error === "canceled") return;
    reader.playing = false;
    showHint("The voice stopped: " + event.error + ". Try another voice in the popup.");
    showState();
  };

  reader.utterance = utterance;
  reader.playing = true;
  showSentence(sentence.range);
  showState();
  speechSynthesis.speak(utterance);
}

function play() {
  if (!reader.sentences.length) return;
  showHint("");
  speakCurrent();
}

function pause() {
  reader.generation += 1;
  reader.playing = false;
  speechSynthesis.cancel();
  showState();
}

function stopReading() {
  reader.generation += 1;
  reader.playing = false;
  reader.sentences = [];
  reader.index = 0;
  if (window.speechSynthesis) speechSynthesis.cancel();
  clearSentence();
  stopPicking();
  showState();
}

function finish() {
  reader.playing = false;
  reader.sentences = [];
  reader.index = 0;
  clearSentence();
  showState();
}

/** Back or forward by one sentence. While paused it only moves the highlight. */
function jump(step) {
  if (!reader.sentences.length) return;
  reader.index = Math.min(reader.sentences.length - 1, Math.max(0, reader.index + step));
  if (reader.playing) speakCurrent();
  else showSentence(reader.sentences[reader.index].range);
}

function readSentences(sentences) {
  if (!sentences.length) {
    showHint("No text to read there.");
    return;
  }
  reader.sentences = sentences;
  reader.index = 0;
  play();
}

/** The ▶/⏸ button. */
function onPlayButton() {
  if (reader.playing) return pause();
  if (reader.picking) return stopPicking();

  const selection = window.getSelection();
  if (selection && !selection.isCollapsed && selection.rangeCount) {
    const range = selection.getRangeAt(0);
    selection.removeAllRanges();          // so our highlight is visible
    return readSentences(sentencesOfSelection(range));
  }
  if (reader.sentences.length) return play();   // resume where we paused
  startPicking();
}

/** "Read all": the whole article, from its first reading block. */
function readAll() {
  stopPicking();
  const first = firstBlock();
  if (!first) return showHint("No text to read on this page.");
  readSentences(blocksFrom(first).flatMap((b) => sentencesFrom(textPieces(b))));
}

/** "Read this paragraph": just one block. */
function readBlock(block) {
  if (!block) return;
  stopPicking();
  readSentences(sentencesFrom(textPieces(block)));
}

/** "Full reading tab": full-mode.js takes the article out and the background opens the tab. */
async function openFull() {
  if (typeof openFullMode !== "function") return;
  showHint("Opening the reading tab…");
  const result = await openFullMode();
  showHint(result && result.ok ? "" : (result && result.error) || "Couldn't open the reading tab.");
}

// ---------------------------------------------------------------- picking a paragraph

let hovered = null;

function startPicking() {
  reader.picking = true;
  showHint("Click a paragraph to start there. Enter = from the top. Esc = cancel.");
  document.addEventListener("mouseover", onPickHover, true);
  document.addEventListener("click", onPickClick, true);
  document.addEventListener("keydown", onPickKey, true);
  showState();
}

function stopPicking() {
  if (!reader.picking) return;
  reader.picking = false;
  if (hovered) hovered.removeAttribute("data-dh-pick");
  hovered = null;
  showHint("");
  document.removeEventListener("mouseover", onPickHover, true);
  document.removeEventListener("click", onPickClick, true);
  document.removeEventListener("keydown", onPickKey, true);
  showState();
}

const isOurs = (event) => reader.ui && event.composedPath().includes(reader.ui.host);

function onPickHover(event) {
  if (isOurs(event)) return;
  const block = outerBlock(event.target);
  if (block === hovered) return;
  if (hovered) hovered.removeAttribute("data-dh-pick");
  hovered = block;
  if (hovered) hovered.setAttribute("data-dh-pick", "");
}

function onPickClick(event) {
  if (isOurs(event)) return;
  const block = outerBlock(event.target) || event.target.closest("div, section, article");
  if (!block) return;
  event.preventDefault();          // a click on a link starts reading, it doesn't open the link
  event.stopPropagation();
  stopPicking();
  readSentences(blocksFrom(block).flatMap((b) => sentencesFrom(textPieces(b))));
}

function onPickKey(event) {
  if (event.key === "Escape") {
    event.preventDefault();
    stopPicking();
  } else if (event.key === "Enter") {
    event.preventDefault();
    const first = firstBlock();
    stopPicking();
    if (first) readSentences(blocksFrom(first).flatMap((b) => sentencesFrom(textPieces(b))));
  }
}

// ---------------------------------------------------------------- showing

/** Highlights the sentence (without changing the page's HTML) and keeps it in view. */
function showSentence(range) {
  if (reader.settings.highlight && window.CSS && CSS.highlights && typeof Highlight === "function") {
    CSS.highlights.set("dh-sentence", new Highlight(range));
  }
  if (reader.settings.follow) {
    const box = range.getBoundingClientRect();
    if (box.height && (box.top < 80 || box.bottom > window.innerHeight - 120)) {
      const calm = reader.settings.calm || matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollBy({ top: box.top - window.innerHeight / 3, behavior: calm ? "auto" : "smooth" });
    }
  }
}

function clearSentence() {
  if (window.CSS && CSS.highlights) CSS.highlights.delete("dh-sentence");
}

function showHint(text) {
  if (reader.ui) reader.ui.hint.textContent = text;
}

function showState() {
  if (!reader.ui) return;
  const { play, rate } = reader.ui;
  const label = reader.playing ? "Pause" : reader.picking ? "Cancel picking" : "Read";
  play.setAttribute("aria-label", label);
  play.title = label;
  play.replaceChildren(icon(reader.playing ? "pause" : "play"));
  rate.textContent = rateLabel(reader.settings.rate);
}

// ---------------------------------------------------------------- the player

const ICONS = {
  play: "M8 5v14l11-7z",
  pause: "M6 5h4v14H6zM14 5h4v14h-4z",
  back: "M6 6h2v12H6zM9.5 12 18 18V6z",
  next: "M16 6h2v12h-2zM6 18l8.5-6L6 6z",
  stop: "M6 6h12v12H6z",
  slower: "M5 11h14v2H5z",
  faster: "M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z",
  all: "M3 5h12v2H3zm0 4h12v2H3zm0 4h8v2H3zm13-4 6 4-6 4z",
  full: "M4 4h7v2H6v5H4zm9 0h7v7h-2V6h-5zM4 13h2v5h5v2H4zm14 5v-5h2v7h-7v-2z"
};

function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", ICONS[name]);
  svg.append(path);
  return svg;
}

const PLAYER_CSS = `
  :host { all: initial !important; position: fixed !important; right: 16px !important;
          bottom: 16px !important; z-index: 2147483647 !important; }
  .bar { position: relative; display: flex; align-items: center; gap: 2px; padding: 6px;
         background: #fbf5e6; color: #222; border: 2px solid #1d6b73; border-radius: 16px;
         box-shadow: 0 4px 18px rgba(0, 0, 0, 0.28); font: 15px/1.2 Verdana, sans-serif; }
  button { all: unset; box-sizing: border-box; width: 40px; height: 40px; display: grid;
           place-items: center; border-radius: 10px; cursor: pointer; color: #1d6b73; }
  button:hover { background: #e3f0ee; }
  button:focus-visible { outline: 3px solid #b3401a; outline-offset: 1px; }
  button.main { width: 48px; height: 48px; border-radius: 50%; background: #1d6b73; color: #fff; }
  button.main:hover { background: #155359; }
  svg { width: 22px; height: 22px; fill: currentColor; }
  .rate { min-width: 3.4em; text-align: center; font-weight: 700; }
  .hint { position: absolute; right: 0; bottom: calc(100% + 8px); width: max-content; max-width: 300px;
          padding: 8px 10px; border-radius: 10px; background: #222; color: #fff; font-size: 14px; line-height: 1.4; }
  .hint:empty { display: none; }
`;

function button(name, label, onClick, extraClass = "") {
  const b = document.createElement("button");
  b.type = "button";
  b.className = extraClass;
  b.dataset.act = name;
  b.setAttribute("aria-label", label);
  b.title = label;
  b.append(icon(name));
  b.addEventListener("click", onClick);
  return b;
}

function changeRate(step) {
  const rate = normalizeSettings({ rate: reader.settings.rate + step }).rate;
  // Saved like a popup change: content.js hears it and calls readAloudUpdate.
  chrome.storage.sync.set({ [SETTINGS_KEY]: { ...reader.settings, rate } });
}

function buildPlayer() {
  const host = document.createElement("dyslexia-helper-player");
  const shadow = host.attachShadow({ mode: "open" });
  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(PLAYER_CSS);
    shadow.adoptedStyleSheets = [sheet];
  } catch {
    const style = document.createElement("style");
    style.textContent = PLAYER_CSS;
    shadow.append(style);
  }

  const bar = document.createElement("div");
  bar.className = "bar";
  bar.setAttribute("role", "region");
  bar.setAttribute("aria-label", "Dyslexia Helper read-aloud");

  const hint = document.createElement("p");
  hint.className = "hint";
  hint.setAttribute("role", "status");

  const rate = document.createElement("span");
  rate.className = "rate";
  rate.title = "Speed";

  const play = button("play", "Read", onPlayButton, "main");
  bar.append(
    hint,
    button("all", "Read the whole page", readAll),
    button("back", "Back one sentence", () => jump(-1)),
    play,
    button("next", "Forward one sentence", () => jump(+1)),
    button("stop", "Stop", stopReading),
    button("slower", "Slower", () => changeRate(-RATE_STEP)),
    rate,
    button("faster", "Faster", () => changeRate(+RATE_STEP))
  );
  // In the reading tab itself there is nothing more to open.
  if (!window.DH_IN_READER) bar.append(button("full", "Open the full reading tab", openFull));
  shadow.append(bar);

  // Clicking the player must not clear the text the user selected on the page.
  shadow.addEventListener("mousedown", (event) => event.preventDefault());

  document.documentElement.append(host);
  reader.ui = { host, play, rate, hint };
  showState();
}

// ---------------------------------------------------------------- ▶ beside each paragraph

const para = { host: null, button: null, block: null, hideTimer: 0 };

const PARA_CSS = `
  :host { all: initial; position: absolute; z-index: 2147483645; display: none; }
  button { all: unset; box-sizing: border-box; width: 34px; height: 34px; border-radius: 50%;
           display: grid; place-items: center; cursor: pointer; background: #1d6b73; color: #fff;
           box-shadow: 0 2px 8px rgba(0, 0, 0, 0.25); }
  button:hover { background: #155359; }
  button:focus-visible { outline: 3px solid #b3401a; outline-offset: 2px; }
  svg { width: 18px; height: 18px; fill: currentColor; }
`;

function buildParaButton() {
  const host = document.createElement("dyslexia-helper-para");
  const shadow = host.attachShadow({ mode: "open" });
  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(PARA_CSS);
    shadow.adoptedStyleSheets = [sheet];
  } catch {
    const style = document.createElement("style");
    style.textContent = PARA_CSS;
    shadow.append(style);
  }
  const b = button("play", "Read this paragraph", () => readBlock(para.block));
  shadow.append(b);
  shadow.addEventListener("mousedown", (event) => event.preventDefault());
  host.addEventListener("mouseenter", () => clearTimeout(para.hideTimer));
  host.addEventListener("mouseleave", hideParaSoon);
  document.documentElement.append(host);
  Object.assign(para, { host, button: b });
  document.addEventListener("mouseover", onParaHover, true);
}

function removeParaButton() {
  document.removeEventListener("mouseover", onParaHover, true);
  clearTimeout(para.hideTimer);
  if (para.host) para.host.remove();
  Object.assign(para, { host: null, button: null, block: null });
}

function hideParaSoon() {
  clearTimeout(para.hideTimer);
  para.hideTimer = setTimeout(() => {
    if (para.host) para.host.style.display = "none";
    para.block = null;
  }, 700);
}

/** Puts the button in the margin left of the paragraph (or on its right if there's no margin). */
function placeParaButton(block) {
  para.block = block;
  const box = block.getBoundingClientRect();
  const left = box.left >= 48 ? box.left - 42 : box.right + 6;
  para.host.style.left = left + window.scrollX + "px";
  para.host.style.top = box.top + window.scrollY + 2 + "px";
  para.host.style.display = "block";
}

function onParaHover(event) {
  const path = event.composedPath();
  if (path.includes(para.host) || (reader.ui && path.includes(reader.ui.host))) return;
  if (reader.picking) return hideParaSoon();
  const block = event.target instanceof Element ? outerBlock(event.target) : null;
  if (!block || block.closest(NOT_ARTICLE) || block.closest(NEVER_READ) || speakable(block.textContent || "").length < 20) {
    hideParaSoon();
    return;
  }
  clearTimeout(para.hideTimer);
  if (block !== para.block) placeParaButton(block);
}

/** Called by content.js whenever the settings change. */
function readAloudUpdate(settings) {
  const before = reader.settings;
  reader.settings = settings;

  if (!settings.reader || !window.speechSynthesis) {
    if (reader.ui) {
      stopReading();
      reader.ui.host.remove();
      reader.ui = null;
    }
    removeParaButton();
    return;
  }
  if (!reader.ui) buildPlayer();
  if (settings.paraButtons && !para.host) buildParaButton();
  if (!settings.paraButtons && para.host) removeParaButton();
  if (!settings.highlight) clearSentence();

  const voiceChanged = before.rate !== settings.rate || before.voice !== settings.voice
    || JSON.stringify(before.voices) !== JSON.stringify(settings.voices);
  if (reader.playing && voiceChanged) speakCurrent();   // restart the sentence with the new speed or voice
  showState();
}
