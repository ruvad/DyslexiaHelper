// Dyslexia Helper: cutting a page's text into solid sections (pure, tested).
//
// Read-aloud plays a page one section at a time. A good section is one topic,
// about a minute long, and never cut in the middle of a paragraph:
//   1. Every heading starts a new section (a heading belongs to what follows it).
//   2. A long run of paragraphs is cut, between paragraphs, once a section
//      reaches TARGET letters, but only if the rest of the topic (up to the
//      next heading) wouldn't fit in it anyway. It is always cut before it
//      would pass MAX.
//   3. Tidying: a section with only headings joins the next one; a short
//      section (under MIN) without a heading joins the one before it, and a
//      short first section joins the next.
// Input: blocks in reading order, [{ kind: "heading" | "text", chars }].
// Output: [{ from, to, chars }]: block numbers from..to-1 form one section.

const SECTION_TARGET = 900;   // about a minute of speech
const SECTION_MAX = 1600;
const SECTION_MIN = 250;

function makeSections(blocks, options = {}) {
  const target = options.target ?? SECTION_TARGET;
  const max = options.max ?? SECTION_MAX;
  const min = options.min ?? SECTION_MIN;

  // How many letters are left in the topic from each block on (up to the next heading).
  const rest = new Array(blocks.length + 1).fill(0);
  for (let i = blocks.length - 1; i >= 0; i--) {
    rest[i] = blocks[i].kind === "heading" ? 0 : Math.max(0, blocks[i].chars || 0) + rest[i + 1];
  }

  // Pass 1: walk the blocks and decide where new sections begin.
  const raw = [];
  let current = null;
  blocks.forEach((block, i) => {
    const heading = block.kind === "heading";
    const chars = Math.max(0, block.chars || 0);
    const startNew = current && (
      (heading && current.text > 0) ||
      (!heading && current.text > 0 && current.chars >= target && current.chars + rest[i] > max) ||
      (!heading && current.text > 0 && current.chars + chars > max)
    );
    if (!current || startNew) {
      current = { from: i, to: i, chars: 0, text: 0, heading };
      raw.push(current);
    }
    current.to = i + 1;
    current.chars += chars;
    if (!heading) current.text += chars;
  });

  // Pass 2: tidy up small pieces.
  const out = [];
  for (const section of raw) {
    const prev = out[out.length - 1];
    if (prev && prev.text === 0) {                         // a lone heading joins what follows
      join(prev, section);
      continue;
    }
    if (prev && section.chars < min && !section.heading && prev.chars + section.chars <= max) {
      join(prev, section);                                  // a short piece joins the one before
      continue;
    }
    out.push({ ...section });
  }
  const last = out[out.length - 1];
  if (out.length > 1 && last.text === 0) join(out[out.length - 2], out.pop());   // a heading left at the end
  if (out.length > 1 && out[0].chars < min && out[0].chars + out[1].chars <= max) {
    const first = out.shift();                              // a short first piece joins the next
    out[0].from = first.from;
    out[0].chars += first.chars;
    out[0].text += first.text;
  }
  return out.map(({ from, to, chars }) => ({ from, to, chars }));
}

/**
 * Leaves out headings with nothing under them: a heading at the very end, or
 * one followed straight away by one of the same or a higher rank (h2 then h2,
 * h3 then h2). Its section is empty: "References", say, once the list of
 * references is skipped.
 * Items: [{ kind, level }] (level 1-6 for h1-h6). Returns the items kept.
 */
function dropEmptyHeadings(items) {
  const kept = [];
  let next = null;   // the next item kept (this walks backwards)
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i];
    if (item.kind === "heading" && (!next || (next.kind === "heading" && next.level <= item.level))) continue;
    kept.push(item);
    next = item;
  }
  return kept.reverse();
}

function join(into, other) {
  into.to = other.to;
  into.chars += other.chars;
  into.text += other.text;
}
