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
