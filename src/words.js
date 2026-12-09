// Dyslexia Helper: small word helpers (pure, tested).
//  - firstLetterOffsets: where the first letters of words or sentences are,
//    for the "first letters" colouring.
//  - HOMOPHONES / homophoneGroup: words that sound alike, each with a short
//    meaning, for the spelling helper ("there, their or they're?").
//  - alignWords / wordAtSpoken: which word of a sentence the voice is saying,
//    for read-aloud's word highlight.

/**
 * Positions of the first letter of every word ("words") or every sentence
 * ("sentences"). Sentences come from the same splitter read-aloud uses
 * (sentenceSpans in reading.js), so both agree where a sentence starts.
 */
function firstLetterOffsets(text, mode) {
  const offsets = [];
  if (mode === "words") {
    const re = /(^|[^\p{L}\p{N}'’])(\p{L})/gu;
    let m;
    while ((m = re.exec(text))) {
      offsets.push(m.index + m[1].length);
      re.lastIndex = m.index + m[0].length;
    }
  } else if (mode === "sentences") {
    for (const span of sentenceSpans(text)) {
      const m = /^["'“‘«(\[]*(\p{L})/u.exec(span.text);   // a quote or bracket may come first
      if (m) offsets.push(span.start + m[0].length - m[1].length);
    }
  }
  return offsets;
}

/** Groups of words that sound the same or almost the same, with a short meaning each. */
const HOMOPHONES = Object.freeze([
  [["there", "a place: over there"], ["their", "belongs to them: their bag"], ["they're", "they are: they're here"]],
  [["your", "belongs to you: your book"], ["you're", "you are: you're late"]],
  [["its", "belongs to it: its tail"], ["it's", "it is: it's cold"]],
  [["to", "toward: go to school"], ["too", "also, or very: too hot"], ["two", "the number 2"]],
  [["then", "next, after that"], ["than", "comparing: taller than me"]],
  [["where", "which place: where is it?"], ["were", "past of are: we were there"], ["we're", "we are"]],
  [["whose", "belongs to who: whose pen?"], ["who's", "who is: who's there?"]],
  [["of", "part of: a cup of tea"], ["off", "not on: turn it off"]],
  [["lose", "not find, or not win"], ["loose", "not tight"]],
  [["affect", "a verb: it affects me"], ["effect", "a noun: the effect"]],
  [["accept", "say yes to"], ["except", "but not"]],
  [["quiet", "not loud"], ["quite", "fairly, very"]],
  [["hear", "with your ears"], ["here", "this place"]],
  [["know", "have in your mind"], ["no", "the opposite of yes"]],
  [["right", "correct, or not left"], ["write", "with a pen"]],
  [["weather", "rain, sun, wind"], ["whether", "if"]],
  [["peace", "no war, calm"], ["piece", "a part of something"]],
  [["by", "next to, or done by"], ["buy", "pay for"], ["bye", "goodbye"]],
  [["through", "in one side, out the other"], ["threw", "past of throw"]],
  [["which", "what one: which one?"], ["witch", "a magic woman"]],
  [["new", "not old"], ["knew", "past of know"]],
  [["one", "the number 1"], ["won", "past of win"]],
  [["our", "belongs to us"], ["hour", "60 minutes"], ["are", "we are"]],
  [["break", "smash, or a rest"], ["brake", "stops a car or bike"]],
  [["passed", "went by, or got through a test"], ["past", "before now"]]
]);

/** The homophone group a word belongs to, as [{ word, meaning }], or null. */
function homophoneGroup(word) {
  const w = String(word || "").toLowerCase().replace(/’/g, "'");
  const group = HOMOPHONES.find((g) => g.some(([x]) => x === w));
  return group ? group.map(([x, meaning]) => ({ word: x, meaning })) : null;
}

/**
 * Lines up the words a voice is given with the sentence on the page. The voice
 * gets `spoken`: the sentence from letter `from` on, cleaned up (speakable()
 * drops marks like [1] and extra spaces), so its letters don't line up with
 * the page's. Returns [{ spoken, start, end }]: where each word starts in the
 * spoken text, and where its letters are in `original` (without the
 * punctuation around it: "said," → "said").
 */
function alignWords(original, spoken, from = 0) {
  const words = [];
  const re = /\S+/g;
  let cursor = from;
  let m;
  while ((m = re.exec(spoken))) {
    const at = original.indexOf(m[0], cursor);
    if (at < 0) continue;
    cursor = at + m[0].length;
    const core = /[\p{L}\p{N}](?:[\p{L}\p{N}'’-]*[\p{L}\p{N}])?/u.exec(m[0]);
    if (!core) continue;   // only punctuation, like "–"
    words.push({ spoken: m.index, start: at + core.index, end: at + core.index + core[0].length });
  }
  return words;
}

/** The word the voice is saying at letter `index` of the spoken text: the last one that starts at or before it. */
function wordAtSpoken(words, index) {
  let found = null;
  for (const word of words) {
    if (word.spoken > index) break;
    found = word;
  }
  return found;
}
