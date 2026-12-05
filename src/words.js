// Dyslexia Helper: small word helpers (pure, tested).
//  - firstLetterOffsets: where the first letters of words or sentences are,
//    for the "first letters" colouring.
//  - HOMOPHONES / homophoneGroup: words that sound alike, each with a short
//    meaning, for the spelling helper ("there, their or they're?").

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
