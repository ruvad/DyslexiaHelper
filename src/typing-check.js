// Dyslexia Helper: spelling check while you type (off until you switch it on).
// In a text box, when you finish a word (space or punctuation) that isn't in
// the word list, a small chip under the box offers the best guess:
//   becos → because   [▶] [Use] [×]
// Nothing changes by itself: only "Use" replaces the word. The word goes to
// the extension's own background script (spelling.js + the word list); it
// never leaves the computer. Passwords, e-mail and web-address boxes are skipped.

const typing = { on: false, host: null, box: null, field: null, word: "", start: 0, asked: 0, hideTimer: 0 };

const TYPING_FIELD = (el) => el && (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && /^(text|search|)$/i.test(el.type)));

const CHIP_CSS = `
  :host { all: initial !important; position: fixed !important; top: 0 !important; left: 0 !important;
          width: 0 !important; height: 0 !important; z-index: 2147483647 !important; }
  .chip { position: fixed; display: flex; align-items: center; gap: 6px; padding: 4px 4px 4px 12px;
          background: #fbf5e6; color: #222; border: 2px solid #1d6b73; border-radius: 22px;
          box-shadow: 0 3px 12px rgba(0, 0, 0, 0.25); font: 16px/1.3 Verdana, sans-serif; }
  .typed { color: #a3201a; text-decoration: line-through; }
  .best { font-weight: 700; letter-spacing: 0.03em; }
  button { all: unset; box-sizing: border-box; cursor: pointer; display: grid; place-items: center;
           min-width: 32px; height: 32px; border-radius: 16px; color: #1d6b73; font-weight: 700; font-size: 14px; }
  button:hover { background: #e3f0ee; }
  button:focus-visible { outline: 3px solid #b3401a; outline-offset: 1px; }
  .use { padding: 0 12px; background: #1d6b73; color: #fff; }
  .use:hover { background: #155359; }
  svg { width: 18px; height: 18px; fill: currentColor; }
`;

function hideChip() {
  clearTimeout(typing.hideTimer);
  if (typing.host) typing.host.remove();
  typing.host = null;
}

function showChip(field, word, start, best) {
  hideChip();
  const host = document.createElement("dyslexia-helper-chip");
  const shadow = host.attachShadow({ mode: "open" });
  addCss(shadow, CHIP_CSS);
  const chip = document.createElement("div");
  chip.className = "chip";
  chip.setAttribute("role", "status");
  const typed = document.createElement("span");
  typed.className = "typed";
  typed.textContent = word;
  const arrow = document.createElement("span");
  arrow.textContent = "→";
  arrow.setAttribute("aria-label", "maybe");
  const shown = matchCase(word, best);
  const right = document.createElement("span");
  right.className = "best";
  right.textContent = shown;
  const hear = button("play", `Hear ${shown}`, () => speakWord(shown));
  const use = document.createElement("button");
  use.className = "use";
  use.textContent = "Use";
  use.setAttribute("aria-label", `Use ${shown}`);
  use.addEventListener("click", () => {
    // Only if the word is still there, exactly as it was typed.
    if (document.contains(field) && field.value.slice(start, start + word.length) === word) {
      field.focus();
      field.setRangeText(shown, start, start + word.length, "preserve");
      field.dispatchEvent(new Event("input", { bubbles: true }));
    }
    hideChip();
  });
  const close = document.createElement("button");
  close.textContent = "×";
  close.setAttribute("aria-label", "Close");
  close.addEventListener("click", hideChip);
  chip.append(typed, arrow, right, hear, use, close);
  shadow.append(chip);
  shadow.addEventListener("mousedown", (event) => event.preventDefault());   // keep the typing focus
  document.documentElement.append(host);

  const box = field.getBoundingClientRect();
  const top = Math.min(box.bottom + 6, window.innerHeight - 52);
  chip.style.top = Math.max(6, top) + "px";
  chip.style.left = Math.max(6, Math.min(box.left, window.innerWidth - 360)) + "px";
  typing.host = host;
  typing.hideTimer = setTimeout(hideChip, 9000);
}

async function onTypingInput(event) {
  const field = event.target;
  if (!typing.on || !TYPING_FIELD(field)) return;
  hideChip();
  if (!event.data || !/^[\s.,!?;:]$/.test(event.data)) return;   // only when a word was just finished
  const caret = field.selectionStart ?? field.value.length;
  const before = field.value.slice(0, caret - 1);
  const match = before.match(/([\p{L}'’]{3,})$/u);
  if (!match) return;
  const word = match[1];
  const start = before.length - word.length;
  const asked = ++typing.asked;
  let result;
  try {
    result = await chrome.runtime.sendMessage({ type: "suggest", word, limit: 1 });
  } catch {
    return;   // the extension was updated: this page's copy can't ask any more
  }
  if (asked !== typing.asked || !result || result.isWord || !result.words || !result.words.length) return;
  showChip(field, word, start, result.words[0].word);
}

/** Called by content.js whenever the settings change. */
function typingCheckUpdate(settings) {
  const want = !!settings.checkTyping;
  if (want === typing.on) return;
  typing.on = want;
  if (want) document.addEventListener("input", onTypingInput, true);
  else {
    document.removeEventListener("input", onTypingInput, true);
    hideChip();
  }
}
