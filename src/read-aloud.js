// Dyslexia Helper: read-aloud inside the page.
//
// A page is read like ONE long recording, cut into sections:
//  - sections.js cuts the article into solid sections (a topic, about a minute each),
//  - timeline.js works out when each sentence is said,
//  - this file speaks one sentence at a time (speechSynthesis).
// Only the section being read and the ones just before and after it are kept
// ready ("loaded"): their sentences, where each one is on the page, and their
// timing. The others are let go and loaded again when they are needed.
//
// ▶ plays. When a section ends, Autoplay (beside ▶ in the bar at the top of the
// section) goes on to the next one. Back / forward jump by seconds (the "skip"
// setting), across sections too, as if the page were one recording, and land
// on the start of a word.
//
// While it speaks, the sentence is highlighted and the word being said is
// highlighted brighter: the voice reports each word ("boundary" events) where
// it can; where it can't (Chrome's Google voices), the word is worked out from
// the time. Holding the "jump" key (Alt at first) and clicking a word makes the
// voice go on from that word.
//
// Honest limits: browser voices make no audio file, so the times are worked
// out from the voice's speed. Every sentence that is spoken is measured, so
// they get more exact as you listen. And Chrome lets a page speak only after
// you have clicked or pressed a key in it once.

/** Elements that hold reading text. The player reads them one by one. */
const TEXT_BLOCKS = "p, li, h1, h2, h3, h4, h5, h6, blockquote, dd, dt, figcaption, td, th, caption, summary, pre";
const HEADINGS = "h1, h2, h3, h4, h5, h6";
/** Parts of a page that are not the article. Reading the page skips them (and first letters do too).
    Line 2: lists of references and footnotes (Wikipedia's, and the standard roles).
    Line 3: fact boxes and notices beside the text (Wikipedia's infobox, "this article needs..." boxes). */
const NOT_ARTICLE = "nav, aside, footer, [role='navigation'], [role='complementary'], [aria-hidden='true'], [data-dh-skip], " +
  ".mw-references-wrap, .reflist, .refbegin, ol.references, [role='doc-endnotes'], [role='doc-bibliography'], .footnotes, " +
  ".infobox, .ambox, .sidebar, .metadata";
/** Never read these, and never read our own player, bars, buttons or bubbles. */
const NEVER_READ = "script, style, noscript, template, dyslexia-helper-player, dyslexia-helper-section, " +
  "dyslexia-helper-ruler, dyslexia-helper-para, dyslexia-helper-spell, dyslexia-helper-chip";

const START = Object.freeze({ section: 0, sentence: 0, char: 0 });

const reader = {
  settings: { ...DEFAULT_SETTINGS },
  doc: null,         // what is being read: { sections, anchor }, or null
  at: START,         // where the voice is, or will go on from: section, sentence, letter
  playing: false,
  picking: false,    // waiting for the user to click a paragraph
  generation: 0,     // +1 on every stop/restart; a late event from an old sentence sees a different number and does nothing
  utterance: null,   // kept here so Chrome can't throw it away mid-sentence
  clock: 0,          // performance.now() when the voice started the current piece; 0 = not speaking
  cps: CPS,          // the voice's speed (letters a second at 1×), learned while listening
  marked: [],        // the blocks marked as the current section
  ui: null,          // the player: { host, play, back, forward, hint }
  bar: null          // the bar at the top of the section: { host, box, play, auto, rate, rateOut, time, timer }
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
    // pieces + lengths + start: so a word inside the sentence can be found on the page, and a click on the page in the sentence
    result.push({ text: span.text, range, chars: span.text.length, pieces, lengths, start: span.start });
  }
  return result;
}

/** A Range over letters a..b of a sentence, or null (text from a text box has no place on the page). */
function rangeIn(sentence, a, b) {
  if (!sentence || !sentence.pieces) return null;
  const p = locate(sentence.lengths, sentence.start + a);
  const q = locate(sentence.lengths, sentence.start + b, true);
  if (!p || !q) return null;
  const range = document.createRange();
  range.setStart(sentence.pieces[p.index].node, sentence.pieces[p.index].start + p.offset);
  range.setEnd(sentence.pieces[q.index].node, sentence.pieces[q.index].start + q.offset);
  return range;
}

/** Which letter of a sentence a point on the page (text node + offset) is, or -1. */
function offsetIn(sentence, node, offset) {
  if (!sentence || !sentence.pieces) return -1;
  let before = 0;
  for (const piece of sentence.pieces) {
    if (piece.node === node && offset >= piece.start && offset <= piece.end) {
      const at = before + offset - piece.start - sentence.start;
      return at >= 0 && at <= sentence.chars ? at : -1;
    }
    before += piece.end - piece.start;
  }
  return -1;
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
    if (speakable(el.textContent || "").length) return outerBlock(el);
  }
  return null;
}

/** How many letters of a block a voice would say. */
function blockChars(block) {
  return speakable(block.textContent || "").length;
}

/** A section: its blocks on the page, and its sentences while it is loaded. */
function newSection(blocks, chars, sentences = null) {
  return { blocks, chars, sentences, fixed: !!sentences, measured: [], seconds: 0 };
}

/**
 * The whole article as sections (not loaded yet). If `start` is outside the
 * article (in a sidebar, say), the reading starts there instead.
 */
function pageDoc(start = null) {
  const first = firstBlock();
  let blocks = first ? blocksFrom(first) : [];
  if (start && !blocks.some((b) => b === start || b.contains(start) || start.contains(b))) blocks = blocksFrom(start);
  const items = dropEmptyHeadings(blocks
    .map((block) => ({ block, kind: block.matches(HEADINGS) ? "heading" : "text", level: Number(block.tagName[1]) || 0, chars: blockChars(block) }))
    .filter((item) => item.chars > 0));
  if (!items.length) return null;
  const cut = makeSections(items);
  return { sections: cut.map((c) => newSection(items.slice(c.from, c.to).map((item) => item.block), c.chars)), anchor: null };
}

/** Groups of sentences ({ block, sentences }) as sections, loaded from the start. */
function docFromGroups(groups, anchor = null) {
  if (!groups.length) return null;
  const cut = makeSections(groups.map((g) => ({
    kind: g.block && g.block.matches(HEADINGS) ? "heading" : "text",
    chars: g.sentences.reduce((n, s) => n + s.chars, 0)
  })));
  return {
    sections: cut.map((c) => {
      const part = groups.slice(c.from, c.to);
      const blocks = [...new Set(part.map((g) => g.block).filter(Boolean))];
      return newSection(blocks, c.chars, part.flatMap((g) => g.sentences));
    }),
    anchor
  };
}

/** A selection as sections. Each paragraph is split on its own, so two
    paragraphs never melt into one sentence. */
function selectionDoc(range) {
  let root = range.commonAncestorContainer;
  if (root.nodeType !== Node.ELEMENT_NODE) root = root.parentElement;
  const groups = [];
  for (const piece of textPieces(root, range)) {
    const block = piece.node.parentElement.closest(TEXT_BLOCKS) || piece.node.parentElement;
    const last = groups[groups.length - 1];
    if (last && last.block === block) last.pieces.push(piece);
    else groups.push({ block, pieces: [piece] });
  }
  for (const group of groups) group.sentences = sentencesFrom(group.pieces);
  return docFromGroups(groups.filter((g) => g.sentences.length));
}

/** Plain text from a text box: sentences with no place on the page to highlight. */
function textDoc(text, anchor = null) {
  const groups = String(text || "").split(/\n+/).map((line) => ({
    block: null,
    sentences: sentenceSpans(line).filter((s) => speakable(s.text)).map((s) => ({ text: s.text, range: null, chars: s.text.length }))
  }));
  return docFromGroups(groups.filter((g) => g.sentences.length), anchor);
}

// ---------------------------------------------------------------- loading and the timeline

/** Keeps the current, previous and next sections loaded and lets go of the rest. */
function prepare(index) {
  reader.doc.sections.forEach((section, i) => {
    if (section.fixed) return;
    const near = Math.abs(i - index) <= 1;
    if (near && !section.sentences) {
      section.sentences = section.blocks.flatMap((block) => sentencesFrom(textPieces(block)));
      section.sentences.forEach((s, k) => { if (section.measured[k]) s.measured = section.measured[k]; });
    } else if (!near && section.sentences) {
      section.seconds = sentencesSeconds(section.sentences, 1, reader.cps);   // remember how long it was
      section.sentences = null;
    }
  });
}

/** A section's length in seconds at 1×: exact-ish when loaded, a guess before that. */
function sectionSeconds(section) {
  if (section.sentences) return sentencesSeconds(section.sentences, 1, reader.cps);
  return section.seconds || guessSeconds(section.chars, 1, reader.cps);
}

const durations = () => reader.doc.sections.map(sectionSeconds);

function currentSentence() {
  const section = reader.doc && reader.doc.sections[reader.at.section];
  return section && section.sentences ? section.sentences[reader.at.sentence] || null : null;
}

/** Where a place is on the whole timeline, in seconds at 1×. */
function timeOf(at) {
  const sentences = reader.doc.sections[at.section].sentences || [];
  let time = sectionStart(durations(), at.section);
  for (let i = 0; i < Math.min(at.sentence, sentences.length); i++) time += sentenceSeconds(sentences[i], 1, reader.cps);
  return time + timeAtChar(at.char, 1, reader.cps);
}

/** How far the voice has got since it started the current piece (seconds at 1×). */
function spokenSeconds() {
  if (!reader.playing || !reader.clock) return 0;
  return ((performance.now() - reader.clock) / 1000) * reader.settings.rate;
}

/** The time now on the whole timeline. */
function nowTime() {
  if (!reader.doc) return 0;
  const sentence = currentSentence();
  const left = sentence ? Math.max(0, sentenceSeconds(sentence, 1, reader.cps) - timeAtChar(reader.at.char, 1, reader.cps)) : 0;
  return timeOf(reader.at) + Math.min(left, spokenSeconds());
}

/** The place the voice has reached, at the start of a word (to pause or restart there). */
function placeNow() {
  const sentence = currentSentence();
  if (!sentence) return reader.at;
  const char = reader.at.char + Math.round(spokenSeconds() * reader.cps);
  return { ...reader.at, char: wordStart(sentence.text, Math.min(sentence.text.length, char)) };
}

/**
 * The place `offset` seconds after the start of section `from` (before it, if
 * negative), at the start of a word; null if that is past the end of the page.
 * Measured from a section, not from the top of the page: loading a section
 * makes the guess of its length more exact, and that must not move a jump.
 */
function placeAt(from, offset) {
  const time = () => Math.max(0, sectionStart(durations(), from) + offset);
  let { section } = locateTime(durations(), time());
  prepare(section);
  const again = locateTime(durations(), time());   // loading changes lengths a little: look once more
  if (again.section !== section) {
    section = again.section;
    prepare(section);
  }
  if (time() >= durations().reduce((sum, d) => sum + d, 0)) return null;
  const sentences = reader.doc.sections[section].sentences;
  const offsetIn = Math.max(0, time() - sectionStart(durations(), section));
  const { sentence, into } = locateInSentences(sentences, offsetIn, 1, reader.cps);
  const s = sentences[sentence];
  return { section, sentence, char: s ? wordStart(s.text, charAtTime(s, into, 1, reader.cps)) : 0 };
}

/** Where a block starts: the first section and sentence at or after it. */
function placeOfBlock(block) {
  const sections = reader.doc.sections;
  const atOrAfter = (node) => node === block || node.contains(block)
    || !!(block.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING);
  let index = sections.findIndex((s) => s.blocks.some(atOrAfter));
  if (index < 0) index = sections.length - 1;   // nothing to read after it (an empty last heading): the last part
  prepare(index);
  const sentence = sections[index].sentences.findIndex((s) => s.range && atOrAfter(s.range.startContainer));
  return { section: index, sentence: Math.max(0, sentence), char: 0 };
}

// ---------------------------------------------------------------- speaking

/** The voice for a language: the reader's choice for it, else the best one (reading.js). */
function voiceFor(lang) {
  if (!window.speechSynthesis) return null;
  return pickVoice(speechSynthesis.getVoices(), reader.settings, lang);
}

/** Speaks from reader.at to the end of that sentence, then goes on by itself. */
function speakAt() {
  if (!reader.doc) return;
  prepare(reader.at.section);
  const section = reader.doc.sections[reader.at.section];
  const sentence = section.sentences[reader.at.sentence];
  if (!sentence) return endOfSection();
  const from = reader.at.char;
  const text = speakable(sentence.text.slice(from));
  if (!text) return nextSentence();

  const generation = ++reader.generation;
  speechSynthesis.cancel();
  stopWordClock();
  const words = alignWords(sentence.text, text, from);
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = reader.settings.rate;
  // Each sentence's own alphabet picks its language, so a Russian sentence on an
  // English page gets a Russian voice.
  const lang = sentenceLang(sentence.text, document.documentElement.lang);
  utterance.lang = lang;
  const voice = voiceFor(lang);
  if (voice) utterance.voice = voice;

  utterance.onstart = () => {
    if (generation !== reader.generation) return;
    reader.clock = performance.now();
    startWordClock(generation, sentence, words);
  };
  // The voice says which word it has reached (most voices on this computer do;
  // Chrome's online Google voices don't: then the word clock guesses from the time).
  utterance.onboundary = (event) => {
    if (generation !== reader.generation || (event.name && event.name !== "word")) return;
    wordClock.heard = true;
    showWord(sentence, wordAtSpoken(words, event.charIndex));
  };
  utterance.onend = () => {
    if (generation !== reader.generation) return;   // stopped or restarted meanwhile
    stopWordClock();
    learn(section, sentence, from, text);
    nextSentence();
  };
  utterance.onerror = (event) => {
    if (generation !== reader.generation) return;
    if (event.error === "interrupted" || event.error === "canceled") return;
    reader.playing = false;
    reader.clock = 0;
    showHint(event.error === "not-allowed"
      ? "Click the page once, then press play again."
      : "The voice stopped (" + event.error + "). Try another voice in the settings.");
    showState();
  };

  reader.utterance = utterance;
  reader.playing = true;
  reader.clock = 0;
  showSentence(sentence.range);
  showWord(sentence, words[0] || null);
  showSection();
  showState();
  speechSynthesis.speak(utterance);
}

// ---------------------------------------------------------------- the word being said

/** Guesses the word from the time, for voices that don't report words. */
const wordClock = { timer: 0, heard: false };

function startWordClock(generation, sentence, words) {
  stopWordClock();
  wordClock.heard = false;
  if (!words.length) return;
  wordClock.timer = setInterval(() => {
    if (generation !== reader.generation || !reader.clock) return stopWordClock();
    if (wordClock.heard) return stopWordClock();         // the voice reports words itself: no guessing
    showWord(sentence, wordAtSpoken(words, Math.round(spokenSeconds() * reader.cps)));
  }, 120);
}

function stopWordClock() {
  clearInterval(wordClock.timer);
  wordClock.timer = 0;
}

let shownWord = null;
/** Highlights one word of the sentence, brighter than the sentence, and lets the ruler and the scrolling follow it. */
function showWord(sentence, word) {
  if (!word || !sentence || word === shownWord) return;
  shownWord = word;
  const range = rangeIn(sentence, word.start, word.end);
  if (!range) return;
  if (reader.settings.highlightWord && window.CSS && CSS.highlights && typeof Highlight === "function") {
    const mark = new Highlight(range);
    mark.priority = 1;   // painted over the sentence's highlight
    CSS.highlights.set("dh-word", mark);
  }
  followRange(range);
  if (typeof rulerFollow === "function") rulerFollow(range);
}

/** The word at letter `char` of the current sentence (where a pause or a jump put us). */
function showWordAt(char) {
  const sentence = currentSentence();
  if (!sentence) return;
  const word = alignWords(sentence.text, sentence.text.slice(char), char)[0];
  shownWord = null;
  showWord(sentence, word || null);
}

function nextSentence() {
  reader.at = { section: reader.at.section, sentence: reader.at.sentence + 1, char: 0 };
  reader.clock = 0;
  speakAt();
}

/** Measures what was just said, so the timeline gets more exact as you listen. */
function learn(section, sentence, from, text) {
  if (!reader.clock) return;
  const seconds = (performance.now() - reader.clock) / 1000;
  const rate = reader.settings.rate;
  reader.cps = calibrate(reader.cps, text.length, seconds, rate);
  if (from === 0 && seconds > 0.3) {
    sentence.measured = Math.round((seconds * rate + SENTENCE_PAUSE) * 100) / 100;
    const k = section.sentences ? section.sentences.indexOf(sentence) : -1;
    if (k >= 0) section.measured[k] = sentence.measured;
  }
}

/** A section is finished: on to the next one (Autoplay), or wait at its start. */
function endOfSection() {
  const next = reader.at.section + 1;
  reader.clock = 0;
  if (next >= reader.doc.sections.length) return finish();
  reader.at = { section: next, sentence: 0, char: 0 };
  if (reader.settings.autoplay) return speakAt();
  reader.generation += 1;
  reader.playing = false;
  prepare(next);
  showPlace();
  showState();
  showHint("Next part ready: press ▶.", 4000);
}

/** Starts, or goes on from reader.at. */
function play() {
  if (!reader.doc) return;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) {
    // Chrome lets a page speak only after a click or a key press in it.
    showPlace();
    showHint("Click the page once, then press play again.");
    return;
  }
  showHint("");
  tellPlaying(true);
  speakAt();
}

function pause() {
  reader.at = placeNow();
  reader.generation += 1;
  reader.playing = false;
  reader.clock = 0;
  stopWordClock();
  speechSynthesis.cancel();
  showWordAt(reader.at.char);
  showState();
  showTime();
}

function toggle() {
  if (reader.playing) pause();
  else if (reader.doc) play();
}

function stopReading() {
  reader.generation += 1;
  reader.playing = false;
  reader.clock = 0;
  stopWordClock();
  stopFollowing();
  if (reader.doc) tellPlaying(false);
  reader.doc = null;
  reader.at = START;
  if (window.speechSynthesis) speechSynthesis.cancel();
  clearSentence();
  hideSection();
  stopPicking();
  showState();
}

function finish() {
  stopReading();
  showHint("The end.", 3000);
}

/** Back (negative) or forward by `seconds` on the whole timeline, across sections too. */
function seek(seconds) {
  if (!reader.doc) return showHint("Press ▶ first.", 2500);
  const from = reader.at.section;
  const into = nowTime() - sectionStart(durations(), from);   // how far into this section we are
  const wasPlaying = reader.playing;
  reader.generation += 1;   // the sentence being said must not move us on when it ends
  reader.clock = 0;
  const place = placeAt(from, into + seconds);
  if (!place) return finish();   // past the end: like a recording, it ends
  reader.at = place;
  if (wasPlaying) speakAt();
  else showPlace();
  showTime();
}

/** Loads something new to read and plays it from the place `where()` finds. */
function startReading(doc, where = () => START) {
  stopReading();
  if (!doc) return showHint("No text to read there.", 3000);
  reader.doc = doc;
  reader.at = where();
  play();
}

/** The ▶ in the player. */
function onPlayButton() {
  if (reader.playing) return pause();
  if (reader.picking) return stopPicking();

  const selection = window.getSelection();
  if (selection && !selection.isCollapsed && selection.rangeCount) {
    const range = selection.getRangeAt(0);
    selection.removeAllRanges();          // so our highlight is visible
    return startReading(selectionDoc(range));
  }
  if (reader.doc) return play();          // go on where we paused
  startPicking();
}

/** "Read all": the whole article, from the top. */
function readAll() {
  stopPicking();
  startReading(pageDoc());
}

/** ▶ beside a paragraph, or a click while picking: the page's timeline, from that block. */
function readFromBlock(block) {
  if (!block) return;
  stopPicking();
  startReading(pageDoc(block), () => placeOfBlock(block));
}

/** The first reading block on screen, for the play key when nothing is loaded yet. */
function firstVisibleBlock() {
  const doc = pageDoc();
  if (!doc) return null;
  const blocks = doc.sections.flatMap((s) => s.blocks);
  const box = (b) => b.getBoundingClientRect();
  // The first block that starts on screen; else the one that fills the screen; else the top.
  return blocks.find((b) => box(b).top >= -10 && box(b).top < window.innerHeight)
    || blocks.find((b) => box(b).bottom > 0) || blocks[0];
}

/** The keyboard shortcuts (chrome.commands, sent here by the background script). */
function readerCommand(name) {
  if (!reader.ui) return false;   // read-aloud is switched off
  if (name === "back") seek(-reader.settings.skip);
  else if (name === "forward") seek(reader.settings.skip);
  else if (name === "play") {
    if (reader.playing) pause();
    else if (reader.doc) play();
    else readFromBlock(firstVisibleBlock());
  }
  return true;
}

/** Right-click → "Read aloud": the selection, or the text box you clicked in. */
function readFromMenu(selectionText) {
  if (!reader.ui) return false;
  const ctx = (typeof spell !== "undefined" && spell.context) || {};   // where you right-clicked (spell-bubble.js)
  if (ctx.field && document.contains(ctx.field)) {
    const value = ctx.field.value || "";
    startReading(textDoc(ctx.end > ctx.start ? value.slice(ctx.start, ctx.end) : value, ctx.field));
  } else if (ctx.range && !ctx.range.collapsed) {
    startReading(selectionDoc(ctx.range));
  } else if (ctx.editable && document.contains(ctx.editable)) {
    const range = document.createRange();
    range.selectNodeContents(ctx.editable);
    startReading(selectionDoc(range));
  } else {
    startReading(textDoc(selectionText));
  }
  return true;
}

/** Tells the background script which tab is reading, so the keys go there. */
function tellPlaying(on) {
  try {
    const sent = chrome.runtime.sendMessage({ type: "playing", on });
    if (sent && sent.catch) sent.catch(() => {});
  } catch {
    // The extension was updated or removed: this copy of the script can't reach it any more.
  }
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

/** Was this event on our own player or section bar? */
function isOurs(event) {
  const path = event.composedPath();
  return !!((reader.ui && path.includes(reader.ui.host)) || (reader.bar && path.includes(reader.bar.host)));
}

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
  readFromBlock(block);
}

function onPickKey(event) {
  if (event.key === "Escape") {
    event.preventDefault();
    stopPicking();
  } else if (event.key === "Enter") {
    event.preventDefault();
    readAll();
  }
}

// ---------------------------------------------------------------- showing

/** Highlights the sentence (without changing the page's HTML) and keeps it in view. */
function showSentence(range) {
  if (!range) return clearSentence();   // text from a text box has no place on the page
  if (reader.settings.highlight && window.CSS && CSS.highlights && typeof Highlight === "function") {
    CSS.highlights.set("dh-sentence", new Highlight(range));
  }
  if (window.CSS && CSS.highlights) CSS.highlights.delete("dh-word");
  shownWord = null;
  // Follow the sentence's first line; then each word as it is said (showWord).
  const first = [...range.getClientRects()].find((r) => r.height > 0);
  if (first) followBox(first);
  if (typeof rulerFollow === "function") rulerFollow(range);
}

function clearSentence() {
  if (window.CSS && CSS.highlights) {
    CSS.highlights.delete("dh-sentence");
    CSS.highlights.delete("dh-word");
  }
  shownWord = null;
}

// ---------------------------------------------------------------- following along (scrolling)
//
// The page scrolls only when the words being read leave a comfortable band in
// the middle of the window, and then glides (slow start, slow end) to bring
// them to a third of the way down. If you scroll yourself, it waits 4 seconds
// before following again. "Calm" or the computer's "reduce motion" setting:
// it jumps instead of gliding. "Follow" off: it never scrolls.

const following = { frame: 0, userUntil: 0, lastDelta: 0 };

function followRange(range) {
  const box = [...range.getClientRects()].find((r) => r.height > 0);
  if (box) followBox(box);
}

function followBox(box) {
  if (!reader.settings.follow || performance.now() < following.userUntil) return;
  const delta = followDelta(box.top, box.bottom, window.innerHeight);
  if (!delta || following.frame) return;   // in the comfortable band, or already gliding there
  following.lastDelta = delta;
  const calm = reader.settings.calm || matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (calm) return window.scrollBy(0, delta);
  const from = window.scrollY;
  const started = performance.now();
  const duration = scrollDuration(delta);
  const step = (now) => {
    const t = Math.min(1, (now - started) / duration);
    window.scrollTo(window.scrollX, from + delta * easeInOut(t));
    following.frame = t < 1 ? requestAnimationFrame(step) : 0;
  };
  following.frame = requestAnimationFrame(step);
}

function stopFollowing() {
  if (following.frame) cancelAnimationFrame(following.frame);
  following.frame = 0;
}

/** You scrolled yourself: stop gliding, and don't follow for a few seconds. */
function onUserScroll(event) {
  if (event.type === "keydown" && !["PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown", " "].includes(event.key)) return;
  if (!reader.doc) return;
  stopFollowing();
  following.userUntil = performance.now() + 4000;
}

// ---------------------------------------------------------------- jumping to a word

/** Where a point on the page is in what is being read: { section, sentence, char }, or null. */
function placeOfPoint(node, offset) {
  if (!reader.doc || !node || node.nodeType !== Node.TEXT_NODE) return null;
  const sections = reader.doc.sections;
  const index = sections.findIndex((s) => s.sentences
    ? s.sentences.some((sentence) => offsetIn(sentence, node, offset) >= 0)
    : s.blocks.some((block) => block.contains(node)));
  if (index < 0) return null;
  prepare(index);
  const sentences = sections[index].sentences || [];
  for (let k = 0; k < sentences.length; k++) {
    const char = offsetIn(sentences[k], node, offset);
    if (char < 0) continue;
    const start = wordStart(sentences[k].text, Math.min(char, sentences[k].chars));
    return { section: index, sentence: k, char: start };
  }
  return null;
}

/** The text position under the mouse. */
function pointAt(event) {
  const caret = document.caretRangeFromPoint && document.caretRangeFromPoint(event.clientX, event.clientY);
  return caret ? { node: caret.startContainer, offset: caret.startOffset } : null;
}

/** Alt+click (or the chosen combination) on a word: the voice goes on from it. */
function onJumpClick(event) {
  if (!reader.ui || !isJumpEvent(event, reader.settings) || isOurs(event)) return;
  if (para.host && event.composedPath().includes(para.host)) return;
  const point = pointAt(event);
  if (!point) return;
  let place = placeOfPoint(point.node, point.offset);
  if (!place && !reader.doc && reader.settings.jumpKey !== "none") {
    // Nothing is being read yet: read the page, from that word.
    const block = outerBlock(point.node.parentElement);
    if (!block) return;
    stopPicking();
    stopReading();
    reader.doc = pageDoc(block);
    place = reader.doc && placeOfPoint(point.node, point.offset);
    if (!place) { reader.doc = null; return; }
  }
  if (!place) return;
  event.preventDefault();          // no link opened, no download (Alt+click), no new tab (Ctrl+click)
  event.stopPropagation();
  const selection = window.getSelection();
  if (selection && event.type === "dblclick") selection.removeAllRanges();   // a double-click selects the word
  reader.generation += 1;
  reader.clock = 0;
  stopFollowing();
  reader.at = place;
  play();
  showTime();
}

/** A middle click must not start the page's auto-scrolling when it is a jump. */
function onJumpMouseDown(event) {
  if (event.button === 1 && reader.settings.jumpMouse === "middle" && reader.doc
      && isJumpEvent({ ...pick(event), type: "auxclick" }, reader.settings)) event.preventDefault();
}
const pick = (e) => ({ altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey, button: e.button });

/** While the jump key is held (or always, if no key is needed), the word under the mouse is underlined. */
let hoverFrame = 0;
let hoverEvent = null;
function onJumpHover(event) {
  hoverEvent = event;
  if (!hoverFrame) hoverFrame = requestAnimationFrame(showHover);
}
function showHover() {
  hoverFrame = 0;
  const event = hoverEvent;
  const s = reader.settings;
  const keyHeld = event && (s.jumpKey === "none" ? !!reader.doc
    : s.jumpKey === "alt" ? event.altKey : s.jumpKey === "ctrl" ? (event.ctrlKey || event.metaKey) : s.jumpKey === "shift" ? event.shiftKey : false);
  if (!keyHeld || !window.CSS || !CSS.highlights || typeof Highlight !== "function") return clearHover();
  const point = pointAt(event);
  const text = point && point.node.nodeType === Node.TEXT_NODE ? point.node.data : "";
  if (!text || point.node.parentElement.closest(NEVER_READ)) return clearHover();
  let a = point.offset;
  let b = point.offset;
  while (a > 0 && /[\p{L}\p{N}'’]/u.test(text[a - 1])) a -= 1;
  while (b < text.length && /[\p{L}\p{N}'’]/u.test(text[b])) b += 1;
  if (a === b) return clearHover();
  const range = document.createRange();
  range.setStart(point.node, a);
  range.setEnd(point.node, b);
  CSS.highlights.set("dh-hover", new Highlight(range));
}
function clearHover() {
  if (window.CSS && CSS.highlights) CSS.highlights.delete("dh-hover");
}
function onJumpKeyUp() {
  if (reader.settings.jumpKey !== "none") clearHover();
}

function listenForJumps(on) {
  const method = on ? "addEventListener" : "removeEventListener";
  for (const type of ["click", "dblclick", "auxclick"]) document[method](type, onJumpClick, true);
  document[method]("mousedown", onJumpMouseDown, true);
  document[method]("mousemove", onJumpHover, { capture: true, passive: true });
  document[method]("keyup", onJumpKeyUp, true);
  if (!on) clearHover();
}

/** Shows where reader.at is without speaking (paused, or after a jump while paused). */
function showPlace() {
  if (reader.doc) prepare(reader.at.section);   // a section must be loaded to show a sentence in it
  const sentence = currentSentence();
  if (sentence) showSentence(sentence.range);
  else clearSentence();
  showSection();
}

let hintTimer = 0;
function showHint(text, ms = 0) {
  if (!reader.ui) return;
  clearTimeout(hintTimer);
  reader.ui.hint.textContent = text;
  if (text && ms) hintTimer = setTimeout(() => showHint(""), ms);
}

function showState() {
  const skip = reader.settings.skip;
  if (reader.ui) {
    const { play, back, forward } = reader.ui;
    reader.ui.bar.classList.toggle("mini", !!reader.settings.playerMin);
    const label = reader.playing ? "Pause" : reader.picking ? "Cancel picking" : "Read";
    play.setAttribute("aria-label", label);
    play.title = label;
    play.replaceChildren(icon(reader.playing ? "pause" : "play"));
    back.setAttribute("aria-label", `Back ${skip} seconds`);
    back.title = `Back ${skip} s`;
    back.replaceChildren(icon("rewind", skip));
    forward.setAttribute("aria-label", `Forward ${skip} seconds`);
    forward.title = `Forward ${skip} s`;
    forward.replaceChildren(icon("forward", skip));
  }
  if (reader.bar) {
    const { play, auto, rate, rateOut, host } = reader.bar;
    const label = reader.playing ? "Pause" : "Play";
    play.setAttribute("aria-label", label);
    play.title = label;
    play.replaceChildren(icon(reader.playing ? "pause" : "play"));
    auto.setAttribute("aria-checked", String(!!reader.settings.autoplay));
    reader.bar.follow.setAttribute("aria-pressed", String(!!reader.settings.follow));
    if (host.shadowRoot.activeElement !== rate) rate.value = String(reader.settings.rate);
    rateOut.textContent = rateLabel(reader.settings.rate);
  }
}

// ---------------------------------------------------------------- the section bar

/** Marks the current section's blocks and puts the bar at its top. */
function showSection() {
  if (!reader.doc) return hideSection();
  const section = reader.doc.sections[reader.at.section];
  const blocks = section ? section.blocks : [];
  if (reader.marked.length !== blocks.length || reader.marked[0] !== blocks[0]) {
    for (const block of reader.marked) block.removeAttribute("data-dh-current");
    for (const block of blocks) block.setAttribute("data-dh-current", "");
    reader.marked = blocks.slice();
  }
  if (!reader.bar) buildSectionBar();
  // A custom property: "all: initial" in the bar's own styles would beat a plain display.
  reader.bar.host.style.setProperty("--dh-show", reader.settings.playerMin ? "none" : "block");
  showTime();   // first the time, so the bar has its full width when it is placed
  placeBar();
}

function hideSection() {
  for (const block of reader.marked) block.removeAttribute("data-dh-current");
  reader.marked = [];
  if (!reader.bar) return;
  clearInterval(reader.bar.timer);
  reader.bar.host.remove();
  reader.bar = null;
  window.removeEventListener("scroll", placeBarSoon);
  window.removeEventListener("resize", placeBarSoon);
}

let barFrame = 0;
function placeBarSoon() {
  if (!barFrame) barFrame = requestAnimationFrame(placeBar);
}

/** The empty space to the right of a short, one-line heading, or null. */
function besideHeading(block) {
  if (!block.matches(HEADINGS)) return null;
  const range = document.createRange();
  range.selectNodeContents(block);
  const lines = [...range.getClientRects()].filter((r) => r.width > 0);
  if (!lines.length || lines.some((r) => Math.abs(r.top - lines[0].top) > 4)) return null;   // more than one line
  const text = range.getBoundingClientRect();
  const box = block.getBoundingClientRect();
  return { top: text.top, height: text.height, left: text.right, right: box.right };
}

/**
 * At the top of the section, covering no text: on a short heading's own line,
 * at the right, if it fits; else just above the section. While you scroll
 * through the section it stays on screen.
 */
function placeBar() {
  barFrame = 0;
  const bar = reader.bar;
  if (!bar || !reader.doc) return;
  const section = reader.doc.sections[reader.at.section];
  const blocks = section ? section.blocks : [];
  const first = blocks.find((b) => b.isConnected) || reader.doc.anchor;
  const height = bar.box.offsetHeight || 48;
  const width = bar.box.offsetWidth || 380;
  let top = 8;
  let left = 8;
  if (first && first.isConnected) {
    const start = first.getBoundingClientRect();
    const last = blocks.length ? blocks[blocks.length - 1] : first;
    const end = last.isConnected ? last.getBoundingClientRect().bottom : start.bottom;
    const room = besideHeading(first);
    if (room && room.right - room.left >= width + 24) {
      top = room.top + (room.height - height) / 2;
      left = room.right - width;
    } else {
      top = start.top - height - 8;
      left = start.left;
    }
    top = Math.min(Math.max(8, top), end - height);
  }
  bar.box.style.top = Math.round(top) + "px";
  bar.box.style.left = Math.round(Math.max(8, Math.min(left, window.innerWidth - width - 8))) + "px";
}

function showTime() {
  if (!reader.bar || !reader.doc) return;
  const all = durations();
  const total = all.reduce((sum, d) => sum + d, 0);
  reader.bar.time.textContent = `${formatTime(nowTime())} / ${formatTime(total)}`;
  reader.bar.time.title = `Part ${reader.at.section + 1} of ${all.length}`;
}

/** Saves a setting the way the popup does: content.js hears it and calls readAloudUpdate. */
function saveSetting(change) {
  chrome.storage.sync.set({ [SETTINGS_KEY]: { ...reader.settings, ...change } });
}

const SECTION_CSS = `
  :host { all: initial !important; position: fixed !important; top: 0 !important; left: 0 !important;
          width: 0 !important; height: 0 !important; z-index: 2147483646 !important; display: var(--dh-show, block) !important; }
  .box { position: fixed; display: flex; flex-wrap: wrap; align-items: center; gap: 6px;
         padding: 4px 14px 4px 4px; background: #fbf5e6; color: #222; border: 2px solid #1d6b73;
         border-radius: 28px; box-shadow: 0 3px 12px rgba(0, 0, 0, 0.25); font: 14px/1.2 Verdana, sans-serif; }
  button { all: unset; box-sizing: border-box; cursor: pointer; display: grid; place-items: center; }
  button:focus-visible, input:focus-visible { outline: 3px solid #b3401a; outline-offset: 2px; }
  .main { width: 40px; height: 40px; border-radius: 50%; background: #1d6b73; color: #fff; }
  .main:hover { background: #155359; }
  svg { width: 22px; height: 22px; fill: currentColor; }
  .auto { display: flex; gap: 6px; align-items: center; padding: 4px 6px; border-radius: 16px;
          color: #1d6b73; font-weight: 700; }
  .auto:hover { background: #e3f0ee; }
  .track { position: relative; width: 36px; height: 20px; border-radius: 10px; background: #b9b2a4; }
  .thumb { position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%;
           background: #fff; display: grid; place-items: center; transition: left 0.15s; }
  .thumb svg { width: 10px; height: 10px; fill: #6b665c; }
  .auto[aria-checked="true"] .track { background: #1d6b73; }
  .auto[aria-checked="true"] .thumb { left: 18px; }
  .auto[aria-checked="true"] .thumb svg { fill: #1d6b73; }
  .follow { width: 32px; height: 32px; border-radius: 50%; color: #8a8478; }
  .follow:hover { background: #e3f0ee; }
  .follow[aria-pressed="true"] { color: #fff; background: #1d6b73; }
  .follow svg { width: 20px; height: 20px; }
  .speed { display: flex; align-items: center; gap: 6px; color: #1d6b73; }
  input[type="range"] { width: 76px; margin: 0; accent-color: #1d6b73; cursor: pointer; }
  .rate { min-width: 2.8em; font-weight: 700; color: #222; }
  .time { min-width: 7.6em; color: #4a463f; font-variant-numeric: tabular-nums; }   /* "12:34 / 56:07": the bar keeps its width */
  @media (prefers-reduced-motion: reduce) { .thumb { transition: none; } }
`;

function buildSectionBar() {
  const host = document.createElement("dyslexia-helper-section");
  const shadow = host.attachShadow({ mode: "open" });
  addCss(shadow, SECTION_CSS);

  const box = document.createElement("div");
  box.className = "box";
  box.setAttribute("role", "region");
  box.setAttribute("aria-label", "This part of the page");

  const play = button("play", "Play", toggle, "main");

  const auto = document.createElement("button");
  auto.type = "button";
  auto.className = "auto";
  auto.setAttribute("role", "switch");
  auto.setAttribute("aria-label", "Autoplay: the next part plays by itself");
  auto.title = "Autoplay";
  const track = document.createElement("span");
  track.className = "track";
  const thumb = document.createElement("span");
  thumb.className = "thumb";
  thumb.append(icon("play"));
  track.append(thumb);
  const word = document.createElement("span");
  word.textContent = "Auto";
  auto.append(track, word);
  auto.addEventListener("click", () => saveSetting({ autoplay: !reader.settings.autoplay }));

  const speed = document.createElement("label");
  speed.className = "speed";
  speed.title = "Speed";
  const rate = document.createElement("input");
  rate.type = "range";
  rate.min = String(RATE_MIN);
  rate.max = String(RATE_MAX);
  rate.step = String(RATE_STEP);
  rate.setAttribute("aria-label", "Speed");
  const rateOut = document.createElement("span");
  rateOut.className = "rate";
  rateOut.textContent = rateLabel(reader.settings.rate);
  rate.addEventListener("input", () => { rateOut.textContent = rateLabel(Number(rate.value)); });
  rate.addEventListener("change", () => saveSetting({ rate: normalizeSettings({ rate: Number(rate.value) }).rate }));
  speed.append(icon("speed"), rate, rateOut);

  const time = document.createElement("span");
  time.className = "time";

  const follow = document.createElement("button");
  follow.type = "button";
  follow.className = "follow";
  follow.setAttribute("aria-label", "Follow along: scroll with the reading");
  follow.title = "Follow along";
  follow.append(icon("follow"));
  follow.addEventListener("click", () => saveSetting({ follow: !reader.settings.follow }));

  box.append(play, auto, follow, speed, time);
  shadow.append(box);
  // Clicking the bar must not clear what the user selected (but the slider needs its clicks).
  shadow.addEventListener("mousedown", (event) => { if (event.target !== rate) event.preventDefault(); });

  document.documentElement.append(host);
  reader.bar = { host, box, play, auto, follow, rate, rateOut, time, timer: setInterval(showTime, 500) };
  window.addEventListener("scroll", placeBarSoon, { passive: true });
  window.addEventListener("resize", placeBarSoon, { passive: true });
  showState();
}

// ---------------------------------------------------------------- the player

/** Icons: a string is a filled shape; { line, fill } adds a drawn line. */
const ICONS = {
  play: "M8 5v14l11-7z",
  pause: "M6 5h4v14H6zM14 5h4v14h-4z",
  stop: "M6 6h12v12H6z",
  all: "M3 5h12v2H3zm0 4h12v2H3zm0 4h8v2H3zm13-4 6 4-6 4z",
  full: "M4 4h7v2H6v5H4zm9 0h7v7h-2V6h-5zM4 13h2v5h5v2H4zm14 5v-5h2v7h-7v-2z",
  rewind: { line: "M12 6A7 7 0 1 1 5.94 9.5", fill: "M8.5 6 13 2.6v6.8z" },
  forward: { line: "M12 6A7 7 0 1 0 18.06 9.5", fill: "M15.5 6 11 2.6v6.8z" },
  speed: { line: "M4.5 17a7.5 7.5 0 1 1 15 0M12 17l3.5-4.5" },
  follow: { line: "M3 6h10M3 11h10M3 16h7M18 4v15M15 16l3 3 3-3" },
  grip: "M9 6h2v2H9zm4 0h2v2h-2zM9 11h2v2H9zm4 0h2v2h-2zM9 16h2v2H9zm4 0h2v2h-2z",
  hide: { line: "M6 9l6 6 6-6" },
  speaker: { line: "M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11", fill: "M4 9.5h3.5L12 6v12l-4.5-3.5H4z" }
};

/** An SVG icon; `number` is written in the middle (the seconds on ⟲ and ⟳). */
function icon(name, number) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const shape = typeof ICONS[name] === "string" ? { fill: ICONS[name] } : ICONS[name];
  if (shape.line) {
    const line = document.createElementNS(NS, "path");
    line.setAttribute("d", shape.line);
    line.setAttribute("fill", "none");
    line.setAttribute("stroke", "currentColor");
    line.setAttribute("stroke-width", "2");
    line.setAttribute("stroke-linecap", "round");
    svg.append(line);
  }
  if (shape.fill) {
    const path = document.createElementNS(NS, "path");
    path.setAttribute("d", shape.fill);
    svg.append(path);
  }
  if (number !== undefined) {
    const text = document.createElementNS(NS, "text");
    text.setAttribute("x", "12");
    text.setAttribute("y", "16.2");
    text.setAttribute("text-anchor", "middle");
    text.setAttribute("font-size", "7.5");
    text.setAttribute("font-weight", "700");
    text.setAttribute("font-family", "Verdana, sans-serif");
    text.textContent = String(number);
    svg.append(text);
  }
  return svg;
}

/** Our styles inside a shadow root (where the page's CSS can't reach). */
function addCss(shadow, css) {
  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    shadow.adoptedStyleSheets = [sheet];
  } catch {
    const style = document.createElement("style");
    style.textContent = css;
    shadow.append(style);
  }
}

const PLAYER_CSS = `
  :host { all: initial !important; position: fixed !important; z-index: 2147483647 !important;
          right: var(--dh-right, 16px) !important; bottom: var(--dh-bottom, 16px) !important; }
  .bar { position: relative; display: flex; align-items: center; gap: 2px; padding: 6px;
         background: #fbf5e6; color: #222; border: 2px solid #1d6b73; border-radius: 16px;
         box-shadow: 0 4px 18px rgba(0, 0, 0, 0.28); font: 15px/1.2 Verdana, sans-serif; }
  button { all: unset; box-sizing: border-box; width: 40px; height: 40px; display: grid;
           place-items: center; border-radius: 10px; cursor: pointer; color: #1d6b73; }
  button:hover { background: #e3f0ee; }
  button:focus-visible { outline: 3px solid #b3401a; outline-offset: 1px; }
  button.main { width: 48px; height: 48px; border-radius: 50%; background: #1d6b73; color: #fff; }
  button.main:hover { background: #155359; }
  svg { width: 24px; height: 24px; fill: currentColor; }
  .hint { position: absolute; right: 0; bottom: calc(100% + 8px); width: max-content; max-width: 300px;
          margin: 0; padding: 8px 10px; border-radius: 10px; background: #222; color: #fff; font-size: 14px; line-height: 1.4; }
  .hint:empty { display: none; }
  .hint.under { bottom: auto; top: calc(100% + 8px); }
  .grip { width: 24px; cursor: grab; color: #5f5a50; touch-action: none; }
  .grip:active { cursor: grabbing; }
  .grip svg { width: 20px; height: 26px; }
  .hide svg, .show svg { width: 20px; height: 20px; }
  .show { display: none; }
  .bar.mini > :not(.show):not(.hint) { display: none; }
  .bar.mini .show { display: grid; width: 44px; height: 44px; border-radius: 50%; background: #1d6b73; color: #fff; }
  .bar.mini { padding: 4px; border-radius: 50%; }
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

function buildPlayer() {
  const host = document.createElement("dyslexia-helper-player");
  const shadow = host.attachShadow({ mode: "open" });
  addCss(shadow, PLAYER_CSS);

  const bar = document.createElement("div");
  bar.className = "bar";
  bar.setAttribute("role", "region");
  bar.setAttribute("aria-label", "Dyslexia Helper read-aloud");

  const hint = document.createElement("p");
  hint.className = "hint";
  hint.setAttribute("role", "status");

  const play = button("play", "Read", onPlayButton, "main");
  const back = button("rewind", "Back", () => seek(-reader.settings.skip));
  const forward = button("forward", "Forward", () => seek(reader.settings.skip));
  const grip = button("grip", "Move the player: drag it, or use the arrow keys", () => {}, "grip");
  const hide = button("hide", "Hide the player (the keys still work)", () => saveSetting({ playerMin: true }), "hide");
  const show = button("speaker", "Show the player", () => saveSetting({ playerMin: false }), "show");
  bar.append(hint, grip, button("all", "Read the whole page", readAll), back, play, forward, button("stop", "Stop", stopReading));
  // In the reading tab itself there is nothing more to open.
  if (!window.DH_IN_READER) bar.append(button("full", "Open the full reading tab", openFull));
  bar.append(hide, show);
  shadow.append(bar);

  // Clicking the player must not clear the text the user selected on the page.
  shadow.addEventListener("mousedown", (event) => event.preventDefault());
  grip.addEventListener("pointerdown", startDrag);
  grip.addEventListener("keydown", onGripKey);

  document.documentElement.append(host);
  reader.ui = { host, bar, play, back, forward, hint, grip, hide, show };
  placePlayer();
  window.addEventListener("resize", onPlayerResize, { passive: true });
  showState();
}

// ---------------------------------------------------------------- moving and hiding the player
//
// The player sits playerRight / playerBottom px from the window's right and
// bottom edges (saved, so it stays where you put it on every page), always
// kept inside the window. Hidden, it is one small round button; the bar
// above the part hides too, and reading and the keys go on.

function placePlayer(spot = null) {
  const ui = reader.ui;
  if (!ui) return;
  const where = spot && Number.isFinite(spot.right) && Number.isFinite(spot.bottom)
    ? spot : { right: reader.settings.playerRight, bottom: reader.settings.playerBottom };
  const width = ui.bar.offsetWidth || 340;
  const height = ui.bar.offsetHeight || 60;
  const view = document.documentElement;   // the window without its scrollbars
  const right = Math.round(Math.min(Math.max(0, where.right), Math.max(0, (view.clientWidth || window.innerWidth) - width)));
  const bottom = Math.round(Math.min(Math.max(0, where.bottom), Math.max(0, (view.clientHeight || window.innerHeight) - height)));
  // Custom properties: "all: initial" in the player's own styles can't wipe them out.
  ui.host.style.setProperty("--dh-right", right + "px");
  ui.host.style.setProperty("--dh-bottom", bottom + "px");
  // Near the top of the window, hints open below the player instead of above it.
  ui.hint.classList.toggle("under", (view.clientHeight || window.innerHeight) - bottom - height < 90);
  return { right, bottom };
}

/** A smaller window: keep the player inside it (the saved place stays the same). */
function onPlayerResize() {
  placePlayer();
}

let drag = null;
function startDrag(event) {
  if (event.button !== 0) return;
  event.preventDefault();
  const grip = reader.ui.grip;
  try {
    grip.setPointerCapture(event.pointerId);   // keep getting the moves even outside the grip
  } catch {
    // A pointer Chrome doesn't know (in tests): drag without capturing it.
  }
  drag = { x: event.clientX, y: event.clientY, right: reader.settings.playerRight, bottom: reader.settings.playerBottom, spot: null };
  const move = (e) => {
    drag.spot = placePlayer({ right: drag.right - (e.clientX - drag.x), bottom: drag.bottom - (e.clientY - drag.y) });
  };
  const end = () => {
    grip.removeEventListener("pointermove", move);
    grip.removeEventListener("pointerup", end);
    grip.removeEventListener("pointercancel", end);
    if (drag && drag.spot) saveSetting({ playerRight: drag.spot.right, playerBottom: drag.spot.bottom });
    drag = null;
  };
  grip.addEventListener("pointermove", move);
  grip.addEventListener("pointerup", end);
  grip.addEventListener("pointercancel", end);
}

/** Arrow keys on the grip move the player 20 px (Shift: 80 px). */
function onGripKey(event) {
  const step = event.shiftKey ? 80 : 20;
  const moves = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
  const move = moves[event.key];
  if (!move) return;
  event.preventDefault();
  const spot = placePlayer({ right: reader.settings.playerRight + move[0], bottom: reader.settings.playerBottom + move[1] });
  saveSetting({ playerRight: spot.right, playerBottom: spot.bottom });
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
  addCss(shadow, PARA_CSS);
  const b = button("play", "Read from here", () => readFromBlock(para.block));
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
  if (path.includes(para.host) || isOurs(event)) return;
  if (reader.picking) return hideParaSoon();
  const block = event.target instanceof Element ? outerBlock(event.target) : null;
  if (!block || block.closest(NOT_ARTICLE) || block.closest(NEVER_READ) || speakable(block.textContent || "").length < 20) {
    hideParaSoon();
    return;
  }
  clearTimeout(para.hideTimer);
  if (block !== para.block) placeParaButton(block);
}

/** Called by content.js (and the reading tab) whenever the settings change. */
function readAloudUpdate(settings) {
  const before = reader.settings;
  const place = reader.playing ? placeNow() : null;   // measured with the old speed, before it changes
  reader.settings = settings;

  if (!settings.reader || !window.speechSynthesis) {
    if (reader.ui) {
      stopReading();
      reader.ui.host.remove();
      reader.ui = null;
      window.removeEventListener("resize", onPlayerResize);
      listenForJumps(false);
      for (const type of ["wheel", "touchmove", "keydown"]) document.removeEventListener(type, onUserScroll, true);
    }
    removeParaButton();
    return;
  }
  if (!reader.ui) {
    buildPlayer();
    listenForJumps(true);
    for (const type of ["wheel", "touchmove", "keydown"]) document.addEventListener(type, onUserScroll, { capture: true, passive: true });
  }
  if (settings.paraButtons && !para.host) buildParaButton();
  if (!settings.paraButtons && para.host) removeParaButton();
  if (!settings.highlight && window.CSS && CSS.highlights) CSS.highlights.delete("dh-sentence");
  if (!settings.highlightWord && window.CSS && CSS.highlights) CSS.highlights.delete("dh-word");
  if (!settings.follow) stopFollowing();

  const voiceChanged = before.rate !== settings.rate || before.voice !== settings.voice
    || JSON.stringify(before.voices) !== JSON.stringify(settings.voices);
  if (place && voiceChanged) {      // go on from the same word with the new speed or voice
    reader.at = place;
    speakAt();
  }
  placePlayer();
  if (!before.playerMin && settings.playerMin) showHint("Hidden. Reading and the keys go on. Click the button to show it.", 4000);
  showState();
  showTime();
  if (reader.doc) showSection();   // the bar above the part hides and shows with the player
}
