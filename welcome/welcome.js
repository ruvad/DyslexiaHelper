// Dyslexia Helper: the welcome page and its audio guide.
// The background script opens this page once, right after installing. The
// guide starts speaking at once: chrome.tts (Chrome's own voices for
// extensions) may speak without a click first, unlike a web page.
// The words on screen are exactly the words spoken, so you can read along.
// Language: Russian if Chrome is in Russian, English otherwise (EN / RU buttons switch).

const STEPS = [
  {
    symbol: "hello",
    en: ["Hi!", "This is Dyslexia Helper. This one-minute guide shows the main things. You can pause it any time."],
    ru: ["Привет!", "Это Dyslexia Helper, помощник для чтения. Этот гид за минуту покажет главное. Его можно остановить в любой момент."]
  },
  {
    symbol: "pin",
    en: ["Pin it", "Click the puzzle piece at the top right of Chrome, then the pin next to Dyslexia Helper. Now its icon is always there."],
    ru: ["Закрепите", "Нажмите на значок пазла справа вверху в Chrome, а потом на булавку рядом с Dyslexia Helper. Теперь его значок всегда под рукой."]
  },
  {
    symbol: "book",
    en: ["Easy read", "Click the icon and switch on Easy read. Pages get bigger text, more space and a soft background."],
    ru: ["Лёгкое чтение", "Нажмите на значок и включите Easy read. Текст на страницах станет крупнее, между буквами будет больше места, а фон станет мягким."]
  },
  {
    symbol: "play",
    en: ["Listen", "On any page, press play in the player at the bottom right, then click the paragraph to start from. Or press play beside a paragraph."],
    ru: ["Слушайте", "На любой странице нажмите кнопку воспроизведения в плеере справа внизу, а потом щёлкните абзац, с которого начать. Или нажмите такую же кнопку рядом с абзацем."]
  },
  {
    symbol: "parts",
    en: ["Parts and keys", "Pages are read in parts. The bar above the part you hear has pause, autoplay and speed. {back} goes back, {play} pauses, {forward} goes forward. Hold Alt and click a word to jump to it."],
    ru: ["Части и клавиши", "Страница читается по частям. Над частью, которую вы слушаете, есть пауза, автовоспроизведение и скорость. {back}: назад, {play}: пауза, {forward}: вперёд. Чтобы перейти к слову, удерживайте Alt и щёлкните по нему."]
  },
  {
    symbol: "band",
    en: ["Line focus", "Line focus darkens the page except one line, so your eyes keep their place."],
    ru: ["Фокус на строке", "Line focus затемняет страницу, кроме одной строки, и глаза не теряют место."]
  },
  {
    symbol: "pencil",
    en: ["Spelling", "Not sure how a word is spelled? Select it, right-click, and choose Spelling help. Or type it the way it sounds in the Spelling tab."],
    ru: ["Правописание", "Не уверены, как пишется слово? Выделите его, нажмите правой кнопкой и выберите Spelling help. Пока это работает только для английских слов."]
  },
  {
    symbol: "sliders",
    en: ["Settings", "Everything else is in Settings, with a symbol for each. You can play this guide again from there. Happy reading!"],
    ru: ["Настройки", "Всё остальное есть в настройках, у каждого пункта свой значок. Оттуда можно снова включить этот гид. Приятного чтения!"]
  }
];

const WORDS = {
  en: { pause: "Pause", play: "Play", back: "Back", next: "Next", settings: "Open settings", unset: "not set",
        noVoice: "No voices on this computer. You can read the steps below.", noRussian: "" },
  ru: { pause: "Пауза", play: "Играть", back: "Назад", next: "Дальше", settings: "Открыть настройки", unset: "не задано",
        noVoice: "На этом компьютере нет голосов. Шаги можно прочитать ниже.",
        noRussian: "На этом компьютере нет русского голоса, поэтому гид звучит по-английски." }
};

const SYMBOLS = {
  hello: { line: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01" },
  pin: { line: "M9 3h6l-1 6 4 4H6l4-4zM12 13v8" },
  book: { line: "M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5v13" },
  play: { solid: "M8 5v14l11-7z" },
  parts: { line: "M3 8h18v8H3zM13.5 12h4", solid: "M6.5 9.8v4.4l3.6-2.2z" },
  band: { line: "M3 4.5h18M3 19.5h18M3 9.5h18v5H3z" },
  pencil: { line: "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3" },
  sliders: { line: "M4 6h9M17 6h3M15 4v4M4 12h3M11 12h9M9 10v4M4 18h11M19 18h1M17 16v4" }
};

const CONTROLS = {
  play: "M8 5v14l11-7z",
  pause: "M6 5h4v14H6zM14 5h4v14h-4z",
  back: "M6 6h2v12H6zM9.5 12 18 18V6z",
  next: "M16 6h2v12h-2zM6 18l8.5-6L6 6z"
};

const state = { lang: "en", step: 0, playing: false, run: 0, voices: [], keys: {} };
const $ = (id) => document.getElementById(id);

function svg(shape, filled = false) {
  const NS = "http://www.w3.org/2000/svg";
  const el = document.createElementNS(NS, "svg");
  el.setAttribute("viewBox", "0 0 24 24");
  el.setAttribute("aria-hidden", "true");
  const parts = filled ? { solid: shape } : shape;
  for (const [part, cls] of [["line", ""], ["solid", "solid"]]) {
    if (!parts[part]) continue;
    const path = document.createElementNS(NS, "path");
    path.setAttribute("d", parts[part]);
    if (cls) path.setAttribute("class", cls);
    el.append(path);
  }
  return el;
}

// ---------------------------------------------------------------- the keys

/** The read-aloud shortcuts as set in Chrome (they may have been changed, or not set). */
async function loadKeys() {
  const keys = {};
  try {
    for (const c of await chrome.commands.getAll()) {
      if (c.name === "dh-back") keys.back = c.shortcut;
      if (c.name === "dh-play") keys.play = c.shortcut;
      if (c.name === "dh-forward") keys.forward = c.shortcut;
    }
  } catch {
    // No commands API here: the steps say "not set".
  }
  return keys;
}

/** "Ctrl+Shift+7" said aloud: "Control Shift 7" (or in Russian). */
function keyWords(shortcut, lang) {
  if (!shortcut) return WORDS[lang].unset;
  const names = lang === "ru"
    ? { Ctrl: "Контрол", MacCtrl: "Контрол", Shift: "Шифт", Alt: "Альт", Command: "Команд", "⌘": "Команд", "⇧": "Шифт", "⌥": "Опшн", "⌃": "Контрол" }
    : { Ctrl: "Control", MacCtrl: "Control", Shift: "Shift", Alt: "Alt", Command: "Command", "⌘": "Command", "⇧": "Shift", "⌥": "Option", "⌃": "Control" };
  return shortcut.split(/\+|(?=[⌘⇧⌥⌃])|(?<=[⌘⇧⌥⌃])/).filter(Boolean).map((k) => names[k] || k).join(" ");
}

/** A step's words for the voice: {back} becomes "Control Shift 7". */
function spoken(i) {
  const text = STEPS[i][state.lang][1];
  return text.replace(/\{(\w+)\}/g, (_, key) => keyWords(state.keys[key], state.lang));
}

/** A step's words for the screen: {back} becomes key caps. */
function shown(i) {
  const p = document.createElement("p");
  for (const piece of STEPS[i][state.lang][1].split(/(\{\w+\})/)) {
    const key = piece.match(/^\{(\w+)\}$/);
    if (!key) {
      p.append(piece);
      continue;
    }
    const shortcut = state.keys[key[1]];
    if (!shortcut) {
      p.append(WORDS[state.lang].unset);
      continue;
    }
    const kbd = document.createElement("kbd");
    kbd.textContent = shortcut;
    p.append(kbd);
  }
  return p;
}

// ---------------------------------------------------------------- the page

function render() {
  const words = WORDS[state.lang];
  document.documentElement.lang = state.lang;
  $("steps").replaceChildren(...STEPS.map((step, i) => {
    const li = document.createElement("li");
    li.className = "step";
    li.dataset.step = String(i);
    const sym = document.createElement("div");
    sym.className = "sym";
    sym.append(svg(SYMBOLS[step.symbol]));
    const body = document.createElement("div");
    const h2 = document.createElement("h2");
    h2.textContent = step[state.lang][0];
    body.append(h2, shown(i));
    li.append(sym, body);
    li.addEventListener("click", () => speak(i));
    return li;
  }));
  $("back").setAttribute("aria-label", words.back);
  $("back").replaceChildren(svg(CONTROLS.back, true));
  $("next").setAttribute("aria-label", words.next);
  $("next").replaceChildren(svg(CONTROLS.next, true));
  $("settings").textContent = words.settings;
  $("lang-en").setAttribute("aria-pressed", String(state.lang === "en"));
  $("lang-ru").setAttribute("aria-pressed", String(state.lang === "ru"));
  showState();
}

function showState() {
  const words = WORDS[state.lang];
  $("play").setAttribute("aria-label", state.playing ? words.pause : words.play);
  $("play").replaceChildren(svg(state.playing ? CONTROLS.pause : CONTROLS.play, true));
  for (const li of document.querySelectorAll(".step")) {
    const now = Number(li.dataset.step) === state.step;
    li.classList.toggle("now", now);
    if (now) li.setAttribute("aria-current", "step");
    else li.removeAttribute("aria-current");
  }
}

function status(text) {
  $("status").textContent = text;
}

// ---------------------------------------------------------------- speaking

/** The best voice for a language: natural (Edge) first, then Google, then the rest. */
function voiceFor(lang) {
  const rank = (v) => (/natural/i.test(v.voiceName) ? 0 : /google/i.test(v.voiceName) ? 1 : v.remote ? 2 : 3);
  return state.voices
    .filter((v) => (v.lang || "").toLowerCase().startsWith(lang))
    .sort((a, b) => rank(a) - rank(b))[0] || null;
}

function speak(i) {
  if (!chrome.tts) return status(WORDS[state.lang].noVoice);
  const run = ++state.run;
  state.step = i;
  state.playing = true;
  showState();
  const item = document.querySelector(`.step[data-step="${i}"]`);
  if (item) item.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  const voice = voiceFor(state.lang);
  const options = {
    lang: state.lang === "ru" ? "ru-RU" : "en-US",
    rate: 0.95,
    onEvent(event) {
      if (run !== state.run) return;   // stopped or moved on meanwhile
      if (event.type === "end") {
        if (i + 1 < STEPS.length) speak(i + 1);
        else {
          state.playing = false;
          showState();
        }
      } else if (event.type === "error") {
        state.playing = false;
        showState();
        status(event.errorMessage || WORDS[state.lang].noVoice);
      }
    }
  };
  if (voice) options.voiceName = voice.voiceName;
  chrome.tts.speak(spoken(i), options, () => {
    if (chrome.runtime.lastError && run === state.run) {
      state.playing = false;
      showState();
      status(chrome.runtime.lastError.message);
    }
  });
}

function stop() {
  state.run += 1;
  state.playing = false;
  if (chrome.tts) chrome.tts.stop();
  showState();
}

function setLang(lang) {
  state.lang = lang;
  status("");
  if (lang === "ru" && state.voices.length && !voiceFor("ru")) {
    state.lang = "en";               // the screen and the voice should say the same words
    status(WORDS.ru.noRussian);
  }
  render();
}

async function start() {
  const ui = (chrome.i18n && chrome.i18n.getUILanguage ? chrome.i18n.getUILanguage() : navigator.language) || "en";
  state.keys = await loadKeys();
  state.voices = chrome.tts ? await chrome.tts.getVoices() : [];
  setLang(ui.toLowerCase().startsWith("ru") ? "ru" : "en");

  $("play").addEventListener("click", () => (state.playing ? stop() : speak(state.step)));
  $("back").addEventListener("click", () => speak(Math.max(0, state.step - 1)));
  $("next").addEventListener("click", () => speak(Math.min(STEPS.length - 1, state.step + 1)));
  $("lang-en").addEventListener("click", () => { stop(); setLang("en"); speak(state.step); });
  $("lang-ru").addEventListener("click", () => { stop(); setLang("ru"); speak(state.step); });
  $("settings").addEventListener("click", () => { stop(); chrome.runtime.openOptionsPage(); });
  window.addEventListener("pagehide", stop);

  if (!state.voices.length) return status(WORDS[state.lang].noVoice);
  speak(0);   // the guide starts by itself
}

start();
