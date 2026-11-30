// Split a text into sentences, for read-aloud.
//
//   splitSentences("Hi there. How are you?")  ->  ["Hi there.", "How are you?"]
//
// PLACEHOLDER written by Claude on Nov 29 because of the deadline: this was
// your part. It passes all 15 tests. To learn it, follow the rebuild guide
// (part "Your sentence splitter"): delete the body, put back the line
//   throw new Error("not written yet");
// and rebuild it with private/SPLITTER-HINTS.md. tests/tests.html is the referee.
//
// Read-aloud speaks one sentence at a time, so "back" and "forward" can jump
// by sentence. It also looks each sentence up in the page to highlight it,
// so every sentence must be copied EXACTLY from the text (just trimmed).
//
// The rules (tests/tests.html checks every one):
//  1. Empty or blank text gives [].
//  2. Each sentence is trimmed and appears in the text exactly as written, in order.
//  3. A sentence ends after . ! or ? (also runs like "?!" or "..."), plus any
//     closing quote or bracket right after them ( ." or .) ), when whitespace
//     and another sentence follow.
//  4. No end after a short form from ABBREVIATIONS ("Dr. Smith" stays together).
//  5. No end when the next word starts with a small letter ("The U.S. is big.").
//  6. A blank line (a new paragraph) always ends a sentence, even without a dot.
//  7. Text with no end mark at all is one sentence.
//  8. Reference marks right after the end mark stay with that sentence:
//     "It is common.[1][2] It runs..." ends after "[2]" (Wikipedia does this).

const ABBREVIATIONS = ["Mr", "Mrs", "Ms", "Dr", "St", "Prof", "e.g", "i.e", "vs"];

function splitSentences(text) {
  const sentences = [];
  const keep = (piece) => {
    const s = piece.trim();
    if (s) sentences.push(s);
  };

  // Rule 6: handle each paragraph on its own.
  for (const paragraph of text.split(/\n\s*\n/)) {
    // A candidate end: end marks, closing quotes/brackets, reference marks
    // like [1] or [citation needed] (rule 8), then whitespace.
    const endMark = /[.!?]+["'”’)\]]*(?:\[[^\][]{1,25}\])*(?=\s)/g;
    let start = 0;
    let match;
    while ((match = endMark.exec(paragraph)) !== null) {
      const end = match.index + match[0].length;
      const wordBefore = paragraph.slice(start, match.index).split(/\s/).pop();
      const nextText = paragraph.slice(end).trimStart();
      if (match[0] === "." && ABBREVIATIONS.includes(wordBefore)) continue;   // rule 4
      if (/^[a-z]/.test(nextText)) continue;                                  // rule 5
      keep(paragraph.slice(start, end));
      start = end;
    }
    keep(paragraph.slice(start));   // rule 7: the rest is the last sentence
  }
  return sentences;
}
