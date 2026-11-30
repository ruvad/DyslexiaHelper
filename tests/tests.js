// Dyslexia Helper tests: a tiny test runner, then the tests.
// Only pure functions are tested here (settings.js, sentences.js, reading.js).

const groups = [];

function group(name, fn) {
  const g = { name, results: [] };
  groups.push(g);
  fn((testName, testFn) => {
    try {
      testFn();
      g.results.push({ name: testName, state: "pass" });
    } catch (error) {
      const waiting = error.message === "not written yet";
      g.results.push({ name: testName, state: waiting ? "wait" : "fail", message: error.message });
    }
  });
}

function same(actual, expected) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a !== b) throw new Error(`got ${a}, expected ${b}`);
}

function ok(condition, message) {
  if (!condition) throw new Error(message);
}

/** WCAG contrast ratio between two colours like "#fbf5e6". */
function contrast(hexA, hexB) {
  const lum = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [hi, lo] = [lum(hexA), lum(hexB)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// ---------------------------------------------------------------- settings

group("Settings: normalizeSettings", (test) => {
  test("nothing saved yet gives the defaults", () => {
    same(normalizeSettings(undefined), { ...DEFAULT_SETTINGS });
  });
  test("a broken value gives the defaults", () => {
    same(normalizeSettings("oops"), { ...DEFAULT_SETTINGS });
  });
  test("valid values are kept", () => {
    const s = normalizeSettings({ on: true, size: 24, spacing: "wider", font: "arial", tint: "dark", rate: 1.5, voice: "v1", ruler: true });
    same([s.on, s.size, s.spacing, s.font, s.tint, s.rate, s.voice, s.ruler], [true, 24, "wider", "arial", "dark", 1.5, "v1", true]);
  });
  test("every switch can be turned off", () => {
    const off = Object.fromEntries(SWITCHES.map((k) => [k, false]));
    const s = normalizeSettings(off);
    ok(SWITCHES.every((k) => s[k] === false), "a switch stayed on");
  });
  test("a switch that isn't true/false is ignored", () => {
    same(normalizeSettings({ calm: "yes", bigText: 0 }).calm, DEFAULT_SETTINGS.calm);
    same(normalizeSettings({ bigText: 0 }).bigText, DEFAULT_SETTINGS.bigText);
  });
  test("unknown choices fall back to the default", () => {
    const s = normalizeSettings({ spacing: "huge", font: "Papyrus", tint: "purple" });
    same([s.spacing, s.font, s.tint], [DEFAULT_SETTINGS.spacing, DEFAULT_SETTINGS.font, DEFAULT_SETTINGS.tint]);
  });
  test("size is kept between 16 and 32, in steps of 2", () => {
    same([normalizeSettings({ size: 4 }).size, normalizeSettings({ size: 99 }).size, normalizeSettings({ size: 21 }).size], [16, 32, 22]);
  });
  test("speed is kept between 0.5 and 2, in steps of 0.1", () => {
    same([normalizeSettings({ rate: 0.1 }).rate, normalizeSettings({ rate: 9 }).rate, normalizeSettings({ rate: 1.04 }).rate], [0.5, 2, 1]);
  });
  test("speed adds up cleanly (1 + 0.1 is 1.1, not 1.1000000000000001)", () => {
    same(normalizeSettings({ rate: 1 + 0.1 }).rate, 1.1);
    same(normalizeSettings({ rate: 0.7 + 0.1 + 0.1 }).rate, 0.9);
  });
  test("values that aren't numbers are ignored", () => {
    same(normalizeSettings({ size: "big", rate: NaN }).size, DEFAULT_SETTINGS.size);
    same(normalizeSettings({ rate: NaN }).rate, DEFAULT_SETTINGS.rate);
  });
  test("names inherited from Object are not accepted as choices", () => {
    same(normalizeSettings({ tint: "toString" }).tint, DEFAULT_SETTINGS.tint);
  });
  test("version 0.1 settings: 'normal' spacing becomes the Spacing switch off", () => {
    const s = normalizeSettings({ on: true, spacing: "normal" });
    same([s.spaced, s.spacing], [false, DEFAULT_SETTINGS.spacing]);
  });
  test("version 0.1 settings: 'page' font and 'none' background become switches off", () => {
    const s = normalizeSettings({ font: "page", tint: "none" });
    same([s.fontOn, s.tintOn], [false, false]);
  });
});

group("Settings: easyReadStyle", (test) => {
  test("off leaves the page alone, whatever the parts say", () => {
    same(easyReadStyle({ ...DEFAULT_SETTINGS, on: false, calm: true }), { flags: [], vars: {} });
  });
  test("defaults switched on: every default part", () => {
    const { flags, vars } = easyReadStyle({ ...DEFAULT_SETTINGS, on: true });
    same(flags, ["on", "size", "spacing", "font", "tint", "short", "upright", "left"]);
    same([vars["--dh-size"], vars["--dh-width"], vars["--dh-line"]], ["20px", "60ch", "1.8"]);
  });
  test("each part's switch removes exactly its own flag", () => {
    const pairs = { bigText: "size", spaced: "spacing", fontOn: "font", tintOn: "tint", shortLines: "short", noItalics: "upright", leftAlign: "left" };
    for (const [key, flag] of Object.entries(pairs)) {
      const { flags } = easyReadStyle({ ...DEFAULT_SETTINGS, on: true, [key]: false });
      ok(!flags.includes(flag), `${key} off still has ${flag}`);
      ok(flags.length === 7, `${key} off removed more than one flag: ${flags}`);
    }
  });
  test("calm adds its flag", () => {
    ok(easyReadStyle({ on: true, calm: true }).flags.includes("calm"), "no calm flag");
  });
  test("a part that's off sets none of its variables", () => {
    const { vars } = easyReadStyle({ on: true, bigText: false, spaced: false, fontOn: false, tintOn: false, shortLines: false });
    same(vars, {});
  });
  test("spacing levels grow letter and word spacing together", () => {
    const em = (v) => parseFloat(v);
    const w = SPACINGS.wide, x = SPACINGS.wider;
    ok(em(w.letter) < em(x.letter) && em(w.word) < em(x.word) && em(w.line) < em(x.line), "a level doesn't grow");
    ok(em(w.word) >= 2 * em(w.letter) && em(x.word) >= 2 * em(x.letter), "word spacing is less than twice the letter spacing");
  });
  test("every variable it can set is listed in STYLE_VARS", () => {
    for (const name of Object.keys(easyReadStyle({ on: true }).vars)) ok(STYLE_VARS.includes(name), name + " missing");
  });
  test("ruler band follows text size and spacing", () => {
    ok(rulerBand({ on: true, size: 28, spacing: "wider" }) > rulerBand({ on: true, size: 20 }), "bigger text, same band");
    same(rulerBand({ on: false }), Math.round(18 * 1.5 * 1.5));
  });
  test("rateLabel shows one decimal", () => {
    same([rateLabel(1), rateLabel(1.5), rateLabel(0.7)], ["1.0×", "1.5×", "0.7×"]);
  });
});

group("Settings: colours are readable (WCAG)", (test) => {
  for (const [name, tint] of Object.entries(TINTS)) {
    test(`${name}: text contrast at least 7:1 (AAA)`, () => {
      const c = contrast(tint.text, tint.bg);
      ok(c >= 7, `only ${c.toFixed(2)}:1`);
    });
    test(`${name}: link contrast at least 4.5:1 (AA)`, () => {
      const c = contrast(tint.link, tint.bg);
      ok(c >= 4.5, `only ${c.toFixed(2)}:1`);
    });
  }
  test("the read-aloud highlight keeps text readable (7:1)", () => {
    const c = contrast("#111111", "#ffe27a");
    ok(c >= 7, `only ${c.toFixed(2)}:1`);
  });
});

// ---------------------------------------------------------------- read-aloud helpers

group("Read-aloud: helpers", (test) => {
  test("speakable drops Wikipedia reference marks", () => {
    same(speakable("Dyslexia is common.[1][23] It runs in families.[a]"), "Dyslexia is common. It runs in families.");
  });
  test("speakable drops [edit] and [citation needed]", () => {
    same(speakable("Causes[edit]"), "Causes");
    same(speakable("It works.[citation needed]"), "It works.");
  });
  test("speakable keeps normal brackets", () => {
    same(speakable("A list [of things] here."), "A list [of things] here.");
  });
  test("a sentence that is only a mark has nothing to say", () => {
    same(speakable(" [12] "), "");
  });
  test("sentenceSpans gives each sentence's place", () => {
    const text = "  One. Two!  Three?";
    const spans = sentenceSpans(text);
    same(spans.map((s) => s.text), ["One.", "Two!", "Three?"]);
    ok(spans.every((s) => text.slice(s.start, s.end) === s.text), "a span points to the wrong place");
  });
  test("sentenceSpans finds a repeated sentence in the right place", () => {
    const spans = sentenceSpans("Yes. No. Yes.");
    same(spans.map((s) => s.start), [0, 5, 9]);
  });
  test("locate: inside the first node", () => {
    same(locate([5, 3, 6], 2), { index: 0, offset: 2 });
  });
  test("locate: a start between two nodes is the next node's start", () => {
    same(locate([5, 3, 6], 5), { index: 1, offset: 0 });
  });
  test("locate: an end between two nodes is the first node's end", () => {
    same(locate([5, 3, 6], 5, true), { index: 0, offset: 5 });
  });
  test("locate: the very end of the text", () => {
    same(locate([5, 3, 6], 14, true), { index: 2, offset: 6 });
  });
  test("locate: past the end gives null", () => {
    same(locate([5, 3], 20), null);
  });
});

// ---------------------------------------------------------------- the splitter

const SPLITTER_CASES = [
  ["empty text", "", []],
  ["blank text", "   \n  ", []],
  ["one sentence", "Hello world.", ["Hello world."]],
  ["three end marks", "One. Two! Three?", ["One.", "Two!", "Three?"]],
  ["no end mark", "No full stop here", ["No full stop here"]],
  ["extra spaces are trimmed", "  Spaces around.   Next one.  ", ["Spaces around.", "Next one."]],
  ["abbreviation: Dr.", "Dr. Smith is here. He waits.", ["Dr. Smith is here.", "He waits."]],
  ["abbreviation: e.g.", "Use a pen, e.g. a blue one. Or not.", ["Use a pen, e.g. a blue one.", "Or not."]],
  ["a number with a dot", "Pi is about 3.14 today. Nice.", ["Pi is about 3.14 today.", "Nice."]],
  ["runs of end marks", "Really?! Yes... I think so.", ["Really?!", "Yes...", "I think so."]],
  ["closing quote after the dot", 'She said "Stop." Then she left.', ['She said "Stop."', "Then she left."]],
  ["small letter after a dot", "The U.S. is big. Canada too.", ["The U.S. is big.", "Canada too."]],
  ["blank line ends a sentence", "A title\n\nThe first line.", ["A title", "The first line."]],
  ["two paragraphs", "First part. Still first.\n\nSecond part!", ["First part.", "Still first.", "Second part!"]],
  ["reference marks stay with their sentence", "It is common.[1][23] It runs in families.[citation needed] Yes.", ["It is common.[1][23]", "It runs in families.[citation needed]", "Yes."]]
];

group("Sentence splitter (src/sentences.js)", (test) => {
  for (const [name, input, expected] of SPLITTER_CASES) {
    test(name, () => same(splitSentences(input), expected));
  }
  test("every sentence is copied exactly from the text, in order", () => {
    for (const [, input] of SPLITTER_CASES) {
      let from = 0;
      for (const sentence of splitSentences(input)) {
        const at = input.indexOf(sentence, from);
        ok(at >= 0, `"${sentence}" isn't in the text after position ${from}`);
        from = at + sentence.length;
      }
    }
  });
});

// ---------------------------------------------------------------- show results

const lines = [];
const out = document.getElementById("results");
for (const g of groups) {
  const count = (s) => g.results.filter((r) => r.state === s).length;
  const pass = count("pass"), fail = count("fail"), wait = count("wait");
  let summary = `${g.name}: ${pass}/${g.results.length} passing`;
  if (fail) summary += `, ${fail} failing`;
  if (wait) summary += `, ${wait} waiting for you`;
  lines.push(summary);

  const h = document.createElement("h2");
  h.textContent = summary;
  const ul = document.createElement("ul");
  for (const r of g.results) {
    const li = document.createElement("li");
    li.className = r.state;
    const mark = { pass: "✓", fail: "✗", wait: "…" }[r.state];
    li.textContent = `${mark} ${r.name}` + (r.state === "fail" ? ` — ${r.message}` : "");
    ul.append(li);
    if (r.state === "fail") lines.push(`  FAIL ${r.name}: ${r.message}`);
  }
  out.append(h, ul);
}
document.getElementById("report").textContent = lines.join("\n");
