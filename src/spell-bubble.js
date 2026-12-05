// Dyslexia Helper: the right-click spelling bubble (page side).
//
// 1. When you right-click, this file remembers WHERE: a text field and the
//    selected part of it, or the selected text on the page.
// 2. You choose "Spelling help" in the menu; the background script works out
//    suggestions (spelling.js + the word list) and sends them here.
// 3. The bubble shows them, each with ▶ to hear it. In a text field "Use"
//    replaces the word; elsewhere "Copy" copies it.

const spell = { host: null, context: null };

const TEXT_INPUT = /^(text|search|email|url|)$/i;

document.addEventListener("contextmenu", (event) => {
  const context = { x: event.clientX, y: event.clientY, field: null, start: 0, end: 0, range: null, editable: null };
  const active = document.activeElement;
  if (active && (active.tagName === "TEXTAREA" || (active.tagName === "INPUT" && TEXT_INPUT.test(active.type)))) {
    context.field = active;
    context.start = active.selectionStart ?? 0;
    context.end = active.selectionEnd ?? 0;
  } else {
    const selection = window.getSelection();
    if (selection && selection.rangeCount) {
      context.range = selection.getRangeAt(0).cloneRange();
      const node = selection.anchorNode && (selection.anchorNode.nodeType === 1 ? selection.anchorNode : selection.anchorNode.parentElement);
      context.editable = node ? node.closest("[contenteditable=''], [contenteditable='true'], [contenteditable='plaintext-only']") : null;
    }
  }
  spell.context = context;
}, true);

/** Puts `replacement` where the misspelled word was. Returns "used", "copied" or "failed". */
async function useSuggestion(word, replacement) {
  const ctx = spell.context || {};
  if (ctx.field && document.contains(ctx.field)) {
    // The selection may include a space after the word; replace only the word.
    const selected = ctx.field.value.slice(ctx.start, ctx.end);
    const at = selected.toLowerCase().indexOf(word.toLowerCase());
    const start = at >= 0 ? ctx.start + at : ctx.start;
    const end = at >= 0 ? start + word.length : ctx.end;
    ctx.field.focus();
    ctx.field.setRangeText(replacement, start, end, "end");
    ctx.field.dispatchEvent(new Event("input", { bubbles: true }));   // so the site notices the change
    return "used";
  }
  if (ctx.editable && ctx.range) {
    const range = ctx.range.cloneRange();
    const text = range.toString();
    if (text.endsWith(" ") && range.endContainer.nodeType === Node.TEXT_NODE && range.endOffset > 0) {
      range.setEnd(range.endContainer, range.endOffset - 1);
    }
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    ctx.editable.focus();
    if (document.execCommand("insertText", false, replacement)) return "used";
  }
  try {
    await navigator.clipboard.writeText(replacement);
    return "copied";
  } catch {
    return "failed";
  }
}

function speakWord(text) {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en";
  const voice = pickVoice(speechSynthesis.getVoices(), reader.settings, "en");
  if (voice) utterance.voice = voice;
  utterance.rate = Math.min(1, reader.settings.rate);
  speechSynthesis.speak(utterance);
}

const SPELL_CSS = `
  :host { all: initial; position: fixed; z-index: 2147483647; }
  .box { width: 280px; max-height: 360px; overflow: auto; box-sizing: border-box; padding: 10px;
         background: #fbf5e6; color: #222; border: 2px solid #1d6b73; border-radius: 14px;
         box-shadow: 0 6px 22px rgba(0,0,0,0.3); font: 16px/1.4 Verdana, sans-serif; }
  .head { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; font-weight: 700; }
  .head span { flex: 1; overflow-wrap: anywhere; }
  .note { margin: 0 0 8px; font-size: 14px; color: #555049; }
  ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
  li { display: flex; align-items: center; gap: 6px; }
  .word { flex: 1; font-size: 18px; letter-spacing: 0.03em; }
  .word small { display: block; font-size: 13px; letter-spacing: 0; color: #555049; }
  .alike { margin-bottom: 10px; padding-bottom: 8px; border-bottom: 1px solid #d8cfbd; }
  button { all: unset; box-sizing: border-box; cursor: pointer; border-radius: 9px; min-height: 34px;
           display: grid; place-items: center; color: #1d6b73; font: inherit; font-size: 14px; font-weight: 700; }
  button:focus-visible { outline: 3px solid #b3401a; outline-offset: 1px; }
  .hear { width: 34px; background: #e3f0ee; }
  .use { padding: 0 10px; border: 2px solid #1d6b73; }
  .close { width: 30px; min-height: 30px; font-size: 18px; color: #555049; }
  button:hover { background: #d4e8e4; }
  svg { width: 18px; height: 18px; fill: currentColor; }
`;

function closeSpellBubble() {
  if (spell.host) spell.host.remove();
  spell.host = null;
  document.removeEventListener("keydown", onSpellKey, true);
  document.removeEventListener("mousedown", onSpellOutside, true);
}

function onSpellKey(event) {
  if (event.key === "Escape") { event.preventDefault(); closeSpellBubble(); }
}

function onSpellOutside(event) {
  if (spell.host && !event.composedPath().includes(spell.host)) closeSpellBubble();
}

/** Shows the bubble for a message from the background: { word, result: { isWord, words } }. */
function showSpellBubble({ word, result }) {
  closeSpellBubble();
  const ctx = spell.context || { x: innerWidth / 2, y: innerHeight / 3 };
  const editable = !!(ctx.field || ctx.editable);
  const host = document.createElement("dyslexia-helper-spell");
  const shadow = host.attachShadow({ mode: "open" });
  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(SPELL_CSS);
    shadow.adoptedStyleSheets = [sheet];
  } catch {
    const style = document.createElement("style");
    style.textContent = SPELL_CSS;
    shadow.append(style);
  }

  const box = document.createElement("div");
  box.className = "box";
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", `Spelling help for ${word}`);

  const head = document.createElement("div");
  head.className = "head";
  const title = document.createElement("span");
  title.textContent = `“${word}”`;
  const close = document.createElement("button");
  close.className = "close";
  close.textContent = "×";
  close.setAttribute("aria-label", "Close");
  close.addEventListener("click", closeSpellBubble);
  head.append(title, close);

  // Words that sound the same (there / their / they're) come first, each with what it means.
  const group = typeof homophoneGroup === "function" ? homophoneGroup(word) : null;
  const inGroup = new Set((group || []).map((g) => g.word));
  const words = ((result && result.words) || []).filter((s) => !inGroup.has(s.word.toLowerCase()));

  const note = document.createElement("p");
  note.className = "note";
  note.setAttribute("role", "status");
  note.textContent = !words.length ? (group ? "" : "No ideas for this one. Try typing it another way in the popup's Spelling tab.")
    : result.isWord ? "This is a word. Words that sound or look alike:" : "Did you mean:";

  /** One line: ▶, the word (and its meaning), Use or Copy. */
  const row = (suggestion, meaning = "") => {
    const shown = matchCase(word, suggestion);
    const li = document.createElement("li");
    const hear = button("play", `Hear ${shown}`, () => speakWord(shown), "hear");
    const text = document.createElement("span");
    text.className = "word";
    text.textContent = shown;
    if (meaning) {
      const small = document.createElement("small");
      small.textContent = meaning;
      text.append(small);
    }
    const use = document.createElement("button");
    use.className = "use";
    use.textContent = editable ? "Use" : "Copy";
    use.setAttribute("aria-label", `${editable ? "Use" : "Copy"} ${shown}`);
    use.addEventListener("click", async () => {
      const outcome = await useSuggestion(word, shown);
      if (outcome === "used") closeSpellBubble();
      else note.textContent = outcome === "copied" ? `Copied “${shown}”.` : "Couldn't copy it here.";
    });
    li.append(hear, text, use);
    return li;
  };

  box.append(head);
  if (group) {
    const same = document.createElement("p");
    same.className = "note";
    same.textContent = "Sound the same:";
    const alike = document.createElement("ul");
    alike.className = "alike";
    for (const item of group) alike.append(row(item.word, item.meaning));
    box.append(same, alike);
  }
  const list = document.createElement("ul");
  for (const suggestion of words) list.append(row(suggestion.word));
  box.append(note, list);
  shadow.append(box);

  // Next to where you right-clicked, but always fully on screen.
  const x = Math.max(8, Math.min(ctx.x + 8, innerWidth - 296));
  const y = Math.max(8, Math.min(ctx.y + 8, innerHeight - 380));
  host.style.left = x + "px";
  host.style.top = y + "px";
  document.documentElement.append(host);
  spell.host = host;
  (shadow.querySelector(".use") || close).focus();
  document.addEventListener("keydown", onSpellKey, true);
  document.addEventListener("mousedown", onSpellOutside, true);
}
