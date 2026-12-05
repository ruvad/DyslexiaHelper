// Dyslexia Helper: the read-aloud timeline (pure, tested).
//
// Browser voices speak text; they don't make audio files. So there is no
// recording to jump around in. Instead this file works out WHEN each sentence
// is spoken, from the voice's speed: a page becomes one long timeline, made of
// sections, made of sentences. "Back 10 seconds" is then simple maths, even
// across the start of a section, and lands on the start of the nearest word.
// Sentences that have already been spoken use their measured length, so the
// timeline gets more exact as you listen.

/** Letters per second at speed 1: about 160 words a minute. */
const CPS = 14;
/** The small gap between two sentences, in seconds at speed 1. */
const SENTENCE_PAUSE = 0.35;

/** How long one sentence takes at `rate`, in seconds. */
function sentenceSeconds(sentence, rate = 1, cps = CPS) {
  if (sentence.measured) return sentence.measured / rate;          // measured at speed 1
  return (sentence.chars / cps + SENTENCE_PAUSE) / rate;
}

/** How long a list of sentences takes. */
function sentencesSeconds(sentences, rate = 1, cps = CPS) {
  let total = 0;
  for (const s of sentences) total += sentenceSeconds(s, rate, cps);
  return total;
}

/** A section we haven't split into sentences yet: a guess from its letters
 *  (about one sentence per 110 letters). */
function guessSeconds(chars, rate = 1, cps = CPS) {
  return (chars / cps + Math.max(1, chars / 110) * SENTENCE_PAUSE) / rate;
}

/** Where a section starts on the whole timeline. */
function sectionStart(durations, index) {
  let t = 0;
  for (let i = 0; i < index; i++) t += durations[i];
  return t;
}

/**
 * Which section a time falls in, and how far into it:
 * { section, offset }. Times before 0 go to the start; times after the end
 * go to the very end of the last section.
 */
function locateTime(durations, time) {
  if (!durations.length) return { section: 0, offset: 0 };
  if (time <= 0) return { section: 0, offset: 0 };
  let start = 0;
  for (let i = 0; i < durations.length; i++) {
    if (time < start + durations[i]) return { section: i, offset: time - start };
    start += durations[i];
  }
  const last = durations.length - 1;
  return { section: last, offset: durations[last] };
}

/** Which sentence an offset into a section falls in: { sentence, into } (seconds into it). */
function locateInSentences(sentences, offset, rate = 1, cps = CPS) {
  if (!sentences.length) return { sentence: 0, into: 0 };
  let start = 0;
  for (let i = 0; i < sentences.length; i++) {
    const d = sentenceSeconds(sentences[i], rate, cps);
    if (offset < start + d) return { sentence: i, into: Math.max(0, offset - start) };
    start += d;
  }
  return { sentence: sentences.length - 1, into: sentenceSeconds(sentences[sentences.length - 1], rate, cps) };
}

/** About how many letters of a sentence have been said after `into` seconds. */
function charAtTime(sentence, into, rate = 1, cps = CPS) {
  return Math.max(0, Math.min(sentence.chars, Math.round(into * rate * cps)));
}

/** How many seconds it takes to reach letter `chars` of a sentence. */
function timeAtChar(chars, rate = 1, cps = CPS) {
  return chars / (rate * cps);
}

/** The start of the word at `offset` (so speech never starts mid-word). */
function wordStart(text, offset) {
  let i = Math.max(0, Math.min(text.length, offset));
  while (i > 0 && /\S/.test(text[i - 1])) i -= 1;
  return i;
}

/** 75.4 -> "1:15" */
function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * Learns the voice's real speed from a sentence that was just spoken:
 * a weighted average, ignoring measurements too short to trust.
 */
function calibrate(cps, chars, seconds, rate = 1) {
  if (!(seconds > 0.5) || chars < 12) return cps;
  const measured = chars / (seconds * rate);
  if (measured < 5 || measured > 40) return cps;
  return Math.round((cps * 0.7 + measured * 0.3) * 100) / 100;
}
