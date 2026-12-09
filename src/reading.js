// Dyslexia Helper: pure helpers for read-aloud (tested in tests/tests.html).
// No document and no chrome.* here, only text and numbers.

/**
 * What the voice should say: drops reference marks like [1], [a], [edit] or
 * [citation needed] (Wikipedia is full of them) and squeezes the spaces.
 * The highlight still covers the original text; only the speech skips them.
 */
function speakable(sentence) {
  return sentence
    .replace(/\[(?:\d+|[a-z]|edit|note \d+|nb \d+|citation needed|clarification needed|verification needed|who\?|when\?)\]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Splits text into sentences AND says where each one is:
 * [{ text, start, end }], so the page can highlight it.
 * Relies on splitSentences copying each sentence exactly (rule 2).
 */
function sentenceSpans(text) {
  const spans = [];
  let from = 0;
  for (const sentence of splitSentences(text)) {
    const start = text.indexOf(sentence, from);
    if (start < 0) continue;   // a splitter mistake must not stop the reading
    const end = start + sentence.length;
    spans.push({ text: sentence, start, end });
    from = end;
  }
  return spans;
}

/** Languages written in the Cyrillic alphabet. */
const CYRILLIC_LANGS = Object.freeze(["ru", "uk", "be", "bg", "sr", "mk", "kk", "ky", "tg", "mn"]);

/**
 * The language of ONE sentence. Its alphabet decides; the page's lang tag
 * says which language of that alphabet. So a Russian sentence on an English
 * page is read by a Russian voice, and an English quote on a Russian page by
 * an English one. Returns a two-letter code like "en" or "ru".
 */
function sentenceLang(text, pageLang) {
  const base = String(pageLang || "en").slice(0, 2).toLowerCase() || "en";
  const cyrillic = (String(text).match(/[Ѐ-ӿ]/g) || []).length;
  const latin = (String(text).match(/[A-Za-z]/g) || []).length;
  if (cyrillic > latin) return CYRILLIC_LANGS.includes(base) ? base : "ru";
  if (latin > cyrillic && CYRILLIC_LANGS.includes(base)) return "en";
  return base;
}

/** How a voice usually sounds, best first: natural (Edge), Google, other online, on this computer. */
function voiceRank(voice) {
  if (/natural/i.test(voice.name)) return 0;
  if (/google/i.test(voice.name)) return 1;
  if (voice.localService === false) return 2;
  return 3;
}

/** "Google US English · online" — so people can see which voices send text away. */
function voiceLabel(voice) {
  const kind = /natural/i.test(voice.name) ? "natural, online"
    : voice.localService === false ? "online" : "on this computer";
  return `${voice.name} · ${kind}`;
}

/** Voices grouped by language ("en" -> [...]), best-sounding first in each group. */
function groupVoices(voices) {
  const groups = new Map();
  for (const voice of voices) {
    const lang = String(voice.lang || "").slice(0, 2).toLowerCase();
    if (!/^[a-z]{2}$/.test(lang)) continue;
    if (!groups.has(lang)) groups.set(lang, []);
    groups.get(lang).push(voice);
  }
  for (const list of groups.values()) {
    list.sort((a, b) => voiceRank(a) - voiceRank(b) || a.name.localeCompare(b.name));
  }
  return groups;
}

/**
 * The voice for a language: the reader's choice for it, else version 0.1's
 * single choice if it speaks that language, else the best-sounding one.
 * null when the computer has no voice for the language.
 */
function pickVoice(voices, settings, lang) {
  const chosen = settings.voices && settings.voices[lang];
  if (chosen) {
    const voice = voices.find((v) => v.voiceURI === chosen);
    if (voice) return voice;
  }
  if (settings.voice) {
    const voice = voices.find((v) => v.voiceURI === settings.voice);
    if (voice && String(voice.lang).toLowerCase().startsWith(lang)) return voice;
  }
  const group = groupVoices(voices).get(lang);
  return group && group.length ? group[0] : null;
}

/** A short sample for the voice test button, in the voice's own language. */
const VOICE_SAMPLES = Object.freeze({
  en: "Hello! This is how I will read to you.",
  ru: "Привет! Вот так я буду читать тебе вслух.",
  uk: "Привіт! Ось так я читатиму тобі вголос.",
  fr: "Bonjour ! Voici comment je vais te lire.",
  de: "Hallo! So werde ich dir vorlesen.",
  es: "¡Hola! Así es como te voy a leer."
});

/** "en" -> "English", "ru" -> "Russian". Falls back to the code itself. */
function languageName(code) {
  try {
    return new Intl.DisplayNames(["en"], { type: "language" }).of(code) || code;
  } catch {
    return code;
  }
}

/**
 * A page's text is cut into many text nodes: "Hello <b>big</b> world" is
 * three. Given each node's length and a position in the joined text, says
 * which node it falls in and where: { index, offset }.
 * atEnd: a position exactly between two nodes belongs to the end of the
 * first one (right for a sentence's end), not the start of the next.
 */
function locate(lengths, position, atEnd = false) {
  let before = 0;
  for (let i = 0; i < lengths.length; i++) {
    const len = lengths[i];
    if (position < before + len || (atEnd && len > 0 && position === before + len)) {
      return { index: i, offset: position - before };
    }
    before += len;
  }
  return null;
}

/**
 * Following along: how far to scroll so the words being read stay easy to
 * see. 0 while they are between 15 % and 70 % of the window's height (so the
 * page doesn't move with every line); otherwise enough to bring them to 30 %.
 */
function followDelta(top, bottom, viewHeight) {
  if (top >= viewHeight * 0.15 && bottom <= viewHeight * 0.7) return 0;
  return Math.round(top - viewHeight * 0.3);
}

/** A gentle glide: slow start, slow end (t and the result go from 0 to 1). */
function easeInOut(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** How long a glide of `distance` px takes: 0.4 to 0.9 seconds, longer for longer distances. */
function scrollDuration(distance) {
  return Math.round(Math.min(900, Math.max(400, 300 + Math.abs(distance) * 0.8)));
}
