// YOUR PART: split a text into sentences, for read-aloud.
//
//   splitSentences("Hi there. How are you?")  ->  ["Hi there.", "How are you?"]
//
// Read-aloud speaks one sentence at a time, so "back" and "forward" can jump
// by sentence. It also looks each sentence up in the page to highlight it,
// so every sentence must be copied EXACTLY from the text (just trimmed).
//
// The rules (tests/tests.html checks every one, in the "Sentence splitter" part):
//  1. Empty or blank text gives [].
//  2. Each sentence is trimmed and appears in the text exactly as written, in order.
//  3. A sentence ends after . ! or ? (also runs like "?!" or "..."), plus any
//     closing quote or bracket right after them ( ." or .) ), when whitespace
//     and another sentence follow.
//  4. No end after a short form from ABBREVIATIONS ("Dr. Smith" stays together).
//  5. No end when the next word starts with a small letter ("The U.S. is big.").
//  6. A blank line (a new paragraph) always ends a sentence, even without a dot.
//  7. Text with no end mark at all is one sentence.
//
// Hints, step by step, are in your private folder: SPLITTER-HINTS.md.
// Run the tests: open tests/tests.html in Chrome and refresh after each change.

const ABBREVIATIONS = ["Mr", "Mrs", "Ms", "Dr", "St", "Prof", "e.g", "i.e", "vs"];

function splitSentences(text) {
  throw new Error("not written yet");   // delete this line and write yours
}
