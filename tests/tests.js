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
    const s = normalizeSettings({ on: true, size: 24, spacing: "wider", font: "arial", tint: "dark", rate: 1.2, voice: "v1", ruler: true });
    same([s.on, s.size, s.spacing, s.font, s.tint, s.rate, s.voice, s.ruler], [true, 24, "wider", "arial", "dark", 1.2, "v1", true]);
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
    same([normalizeSettings({ rate: 0.1 }).rate, normalizeSettings({ rate: 9 }).rate, normalizeSettings({ rate: 1.04 }).rate], [0.5, 1.3, 1]);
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
    const levels = [SPACINGS.wide, SPACINGS.wider, SPACINGS.widest];
    for (let i = 1; i < levels.length; i++) {
      const a = levels[i - 1], b = levels[i];
      ok(em(a.letter) < em(b.letter) && em(a.word) < em(b.word) && em(a.line) < em(b.line), `level ${i} doesn't grow`);
    }
    ok(levels.every((l) => em(l.word) >= 2 * em(l.letter)), "word spacing is less than twice the letter spacing");
  });
  test("every variable it can set is listed in STYLE_VARS", () => {
    for (const name of Object.keys(easyReadStyle({ on: true }).vars)) ok(STYLE_VARS.includes(name), name + " missing");
  });
  test("ruler band follows text size and spacing", () => {
    ok(rulerStyle({ on: true, size: 28, spacing: "wider" }).band > rulerStyle({ on: true, size: 20 }).band, "bigger text, same band");
    same(rulerStyle({ on: false }).band, Math.round(18 * 1.5 * 2));   // 2 lines, each with its own space
    ok(rulerStyle({ rulerLines: 4 }).band > rulerStyle({ rulerLines: 1 }).band, "more lines, same band");
  });
  test("line focus colours come from the settings", () => {
    const r = rulerStyle({ rulerColor: "navy", rulerDark: 0.7, rulerBright: 0.2 });
    same([r.shade, r.bright], ["rgba(16, 32, 72, 0.7)", 1.2]);
    same(rulerStyle({ rulerBright: 0 }).bright, 1);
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

// ---------------------------------------------------------------- version 2: modes and voices

group("Settings: modes and voices", (test) => {
  test("the mode starts as basic", () => {
    same(normalizeSettings(undefined).mode, "basic");
  });
  test("an unknown mode falls back to basic ('full' is an action, not a mode)", () => {
    same([normalizeSettings({ mode: "full" }).mode, normalizeSettings({ mode: "extra" }).mode], ["basic", "extra"]);
  });
  test("extra mode adds the 'extra' flag", () => {
    ok(easyReadStyle({ on: true, mode: "extra" }).flags.includes("extra"), "no extra flag");
    ok(!easyReadStyle({ on: true, mode: "basic" }).flags.includes("extra"), "basic has the extra flag");
  });
  test("voices keep good entries and drop bad ones", () => {
    const s = normalizeSettings({ voices: { en: "g-us", ru: "g-ru", "en-US": "x", fr: 5, de: "" } });
    same(s.voices, { en: "g-us", ru: "g-ru" });
  });
  test("every settings object gets its own voices object", () => {
    const a = normalizeSettings({});
    a.voices.en = "changed";
    same(normalizeSettings({}).voices, {});
    same(DEFAULT_SETTINGS.voices, {});
  });
});

const VOICES = [
  { voiceURI: "ms-david", name: "Microsoft David - English (United States)", lang: "en-US", localService: true },
  { voiceURI: "g-us", name: "Google US English", lang: "en-US", localService: false },
  { voiceURI: "g-ru", name: "Google русский", lang: "ru-RU", localService: false },
  { voiceURI: "ms-irina", name: "Microsoft Irina - Russian (Russia)", lang: "ru-RU", localService: true },
  { voiceURI: "aria", name: "Microsoft Aria Online (Natural) - English (United States)", lang: "en-US", localService: false }
];

group("Read-aloud: languages and voices", (test) => {
  test("a Cyrillic sentence on an English page is Russian", () => {
    same(sentenceLang("Привет, как дела?", "en"), "ru");
  });
  test("a Latin sentence on a Russian page is English", () => {
    same(sentenceLang("Hello there.", "ru"), "en");
  });
  test("Cyrillic on a Ukrainian page stays Ukrainian", () => {
    same(sentenceLang("Привіт!", "uk-UA"), "uk");
  });
  test("no letters: the page's language", () => {
    same([sentenceLang("3.14", "fr"), sentenceLang("Hi", "en-GB"), sentenceLang("Hi", "")], ["fr", "en", "en"]);
  });
  test("automatic picks the best-sounding voice: natural first", () => {
    same(pickVoice(VOICES, normalizeSettings({}), "en").voiceURI, "aria");
  });
  test("the reader's choice for a language wins", () => {
    same(pickVoice(VOICES, normalizeSettings({ voices: { en: "ms-david" } }), "en").voiceURI, "ms-david");
  });
  test("version 0.1's single voice is used only for its own language", () => {
    const s = normalizeSettings({ voice: "ms-irina" });
    same([pickVoice(VOICES, s, "ru").voiceURI, pickVoice(VOICES, s, "en").voiceURI], ["ms-irina", "aria"]);
  });
  test("no voice for a language gives null", () => {
    same(pickVoice(VOICES, normalizeSettings({}), "fr"), null);
  });
  test("voices are grouped by language, best first", () => {
    const groups = groupVoices(VOICES);
    same([...groups.keys()].sort(), ["en", "ru"]);
    same(groups.get("ru").map((v) => v.voiceURI), ["g-ru", "ms-irina"]);
  });
  test("labels say which voices are online", () => {
    ok(voiceLabel(VOICES[1]).endsWith("online") && voiceLabel(VOICES[0]).endsWith("on this computer"), voiceLabel(VOICES[1]));
  });
});

// ---------------------------------------------------------------- version 2: spelling

const FIXTURE_WORDS = `@10
a about after all and are as at be because been but by can come could day did do does down
find first for from get go good had has have he her here him his how i if in into is it its
just know like little long look made make many more my new no not now of on one only or other
our out over people said see she so some than that the their them then there they're these they
this time to two up use very was water way ways we were what when which who will with word would
you your friend phone night light school sad side set note late lot fine fan end box nine three
can't don't dog from form
@20
enough probably woes seed becomes fiend menu bakes bog
@35
different interesting definitely thy nit lite purple woos parable
@40
probe cant`;

const FIXTURE_INDEX = buildSpellIndex(parseWordList(FIXTURE_WORDS));
const rankOf = (typed, word) => suggest(FIXTURE_INDEX, typed, 6).words.findIndex((w) => w.word === word) + 1;

group("Spelling: sound codes and distance", (test) => {
  test("ph sounds like f: phone and fone share a code", () => {
    ok(soundKeys("phone").includes("FN") && soundKeys("fone").includes("FN"), soundKeys("phone").join());
  });
  test("gh can be silent or f: night -> NT, enough -> ANF", () => {
    ok(soundKeys("night").includes("NT"), soundKeys("night").join());
    ok(soundKeys("enough").includes("ANF") && soundKeys("enuf").includes("ANF"), soundKeys("enough").join());
  });
  test("silent first letters: knight -> NT", () => {
    ok(soundKeys("knight").includes("NT"), soundKeys("knight").join());
  });
  test("sch, tion, soft c, soft g", () => {
    ok(soundKeys("school").includes("SKL"), "school " + soundKeys("school").join());
    ok(soundKeys("nation").includes("NXN"), "nation " + soundKeys("nation").join());
    ok(soundKeys("city").includes("ST"), "city " + soundKeys("city").join());
    ok(soundKeys("gem").includes("JM"), "gem " + soundKeys("gem").join());
  });
  test("-ed can sound like t: walked -> WLKT", () => {
    ok(soundKeys("walked").includes("WLKT"), soundKeys("walked").join());
  });
  test("doubled letters count once, but people keeps both p's", () => {
    same([soundKeys("different")[0], soundKeys("diffrent")[0]], ["DFRNT", "DFRNT"]);
    same(soundKeys("people")[0], "PPL");
  });
  test("spelled the way it sounds: phone -> fone, night -> nite", () => {
    same([spellNormal("phone"), spellNormal("night"), spellNormal("school"), spellNormal("which")], ["fone", "nite", "skool", "wikh"]);
  });
  test("silent letters: would -> wud, neighbour -> naybour, listen -> lisen", () => {
    same([spellNormal("would"), spellNormal("neighbour"), spellNormal("listen")], ["wud", "naybour", "lisen"]);
  });
  test("swapped neighbours cost less than one wrong letter: teh -> the", () => {
    same(editCost("teh", "the"), SWAP_COST);
    ok(SWAP_COST < 0.5, "a swap should be cheaper than a mirror letter");
  });
  test("a missing silent e is cheap: becaus -> because", () => {
    same(editCost("becaus", "because"), 0.25);
  });
  test("mirror letters cost half: bog -> dog", () => {
    same(editCost("bog", "dog"), 0.5);
  });
  test("a doubled letter costs little: begining -> beginning", () => {
    same(editCost("begining", "beginning"), 0.4);
  });
  test("the same word costs 0, and the limit stops early", () => {
    same([editCost("word", "word"), editCost("a", "elephant", 1)], [0, Infinity]);
  });
});

group("Spelling: suggestions", (test) => {
  const top1 = { becos: "because", frend: "friend", peple: "people", wen: "when", wich: "which",
    diffrent: "different", definately: "definitely", skool: "school", becuase: "because" };
  const top3 = { sed: "said", wos: "was", thay: "they", enuf: "enough", fone: "phone", nite: "night",
    probly: "probably", teh: "the" };
  for (const [typed, word] of Object.entries(top1)) {
    test(`${typed} -> ${word} (first)`, () => { const r = rankOf(typed, word); ok(r === 1, `rank ${r || "not found"}`); });
  }
  for (const [typed, word] of Object.entries(top3)) {
    test(`${typed} -> ${word} (top 3)`, () => { const r = rankOf(typed, word); ok(r >= 1 && r <= 3, `rank ${r || "not found"}`); });
  }
  test("a real word shows words that sound the same: their -> there, they're", () => {
    const result = suggest(FIXTURE_INDEX, "their");
    ok(result.isWord, "their isn't a word?");
    const words = result.words.map((w) => w.word);
    ok(words.includes("there") && words.includes("they're"), words.join());
  });
  test("a missing apostrophe comes first: cant -> can't, dont -> don't", () => {
    same([rankOf("cant", "can't"), rankOf("dont", "don't")], [1, 1]);
  });
  test("a real word offers mirror and swap mix-ups: bog -> dog, form -> from", () => {
    ok(rankOf("bog", "dog") >= 1 && rankOf("form", "from") >= 1, `dog ${rankOf("bog", "dog")}, from ${rankOf("form", "from")}`);
  });
  test("rare words with a doubled vowel don't beat common ones: wos -> was before woos", () => {
    ok(rankOf("wos", "was") < rankOf("wos", "woos") || rankOf("wos", "woos") === 0, `was ${rankOf("wos", "was")}, woos ${rankOf("wos", "woos")}`);
  });
  test("nothing typed gives nothing", () => {
    same(suggest(FIXTURE_INDEX, "  "), { isWord: false, words: [] });
  });
  test("firstWord and matchCase", () => {
    same([firstWord("  becos, I said"), firstWord("123"), matchCase("Becos", "because"), matchCase("BECOS", "because")],
      ["becos", "", "Because", "BECAUSE"]);
  });
  test("the word list format is read with its levels", () => {
    same(parseWordList("# note\n@10\nthe\n@35\nzebra\n"), [{ word: "the", level: 10 }, { word: "zebra", level: 35 }]);
  });
});

// ---------------------------------------------------------------- version 2: speed test

group("Speed test: the maths", (test) => {
  test("countWords counts words with ' and - inside as one", () => {
    same(countWords("Hello, world! It's 3 o'clock, well-known."), 6);
  });
  test("words per minute", () => {
    same([wordsPerMinute(120, 60000), wordsPerMinute(100, 30000), wordsPerMinute(100, 0)], [120, 200, 0]);
  });
  test("shuffled keeps every item and can be made repeatable", () => {
    let seed = 1;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const a = shuffled([1, 2, 3, 4, 5], random);
    same([...a].sort(), [1, 2, 3, 4, 5]);
    seed = 1;
    same(shuffled([1, 2, 3, 4, 5], random), a);
  });
  test("the looks: plain is no easy-read, wider adds spacing and size", () => {
    same(lookSettings("plain", {}), null);
    const wider = lookSettings("wider", { size: 20 });
    same([wider.spacing, wider.size, wider.on], ["wider", 22, true]);
    same(lookSettings("wider", { size: 32 }).size, 32);
  });
  test("another font: OpenDyslexic, or Verdana if OpenDyslexic is already yours", () => {
    same([lookSettings("font", { font: "arial" }).font, lookSettings("font", { font: "opendyslexic" }).font], ["opendyslexic", "verdana"]);
  });
  test("one round each: a first impression, best = fastest with a right answer", () => {
    const r = summarize([
      { look: "plain", wpm: 150, correct: true }, { look: "yours", wpm: 190, correct: true },
      { look: "wider", wpm: 230, correct: false }, { look: "font", wpm: 170, correct: true }]);
    same([r.best, r.verdict], ["yours", "one-round"]);
  });
  test("skimming doesn't count", () => {
    const r = summarize([{ look: "plain", wpm: 900, correct: true }, { look: "yours", wpm: 180, correct: true }]);
    same(r.best, "yours");
  });
  test("two rounds that don't overlap: clear", () => {
    const r = summarize([
      { look: "yours", wpm: 200, correct: true }, { look: "yours", wpm: 210, correct: true },
      { look: "plain", wpm: 160, correct: true }, { look: "plain", wpm: 170, correct: true }]);
    same([r.best, r.verdict], ["yours", "clear"]);
  });
  test("two rounds that overlap: too close to call", () => {
    const r = summarize([
      { look: "yours", wpm: 200, correct: true }, { look: "yours", wpm: 160, correct: true },
      { look: "plain", wpm: 170, correct: true }, { look: "plain", wpm: 175, correct: true }]);
    same(r.verdict, "too-close");
  });
  test("nothing counts: none; one look counts: single", () => {
    same(summarize([{ look: "plain", wpm: 150, correct: false }]).verdict, "none");
    same(summarize([{ look: "plain", wpm: 150, correct: true }, { look: "yours", wpm: 150, correct: false }]).verdict, "single");
  });
});

group("Speed test: the passages", (test) => {
  test("eight passages with different ids", () => {
    same([PASSAGES.length, new Set(PASSAGES.map((p) => p.id)).size], [8, 8]);
  });
  test("each passage has 100 to 135 words, and they are within 25 words of each other", () => {
    const counts = PASSAGES.map((p) => countWords(p.text));
    ok(counts.every((n) => n >= 100 && n <= 135), counts.join(", "));
    ok(Math.max(...counts) - Math.min(...counts) <= 25, counts.join(", "));
  });
  test("each question has three different options", () => {
    ok(PASSAGES.every((p) => p.question.endsWith("?") && p.options.length === 3 && new Set(p.options).size === 3), "bad question");
  });
});

// ---------------------------------------------------------------- version 3

group("Settings: version 3", (test) => {
  test("new defaults: autoplay on, skip 10 s, first letters off, typing check off", () => {
    const s = normalizeSettings(undefined);
    same([s.autoplay, s.skip, s.firstLetters, s.checkTyping, s.rulerLines], [true, 10, "off", false, 2]);
  });
  test("skip accepts only 5, 10, 15 or 30", () => {
    same([normalizeSettings({ skip: 15 }).skip, normalizeSettings({ skip: 12 }).skip, normalizeSettings({ skip: "30" }).skip], [15, 10, 10]);
  });
  test("first letters: off, words or sentences", () => {
    same([normalizeSettings({ firstLetters: "words" }).firstLetters, normalizeSettings({ firstLetters: "all" }).firstLetters], ["words", "off"]);
  });
  test("line focus numbers are kept in range and rounded", () => {
    const s = normalizeSettings({ rulerDark: 2, rulerBright: 0.123, rulerLines: 7.6, rulerColor: "pink" });
    same([s.rulerDark, s.rulerBright, s.rulerLines, s.rulerColor], [0.95, 0.1, 5, "black"]);
    const w = normalizeSettings({ rulerWidth: 90, rulerSnap: "yes", rulerAbove: -30, rulerBelow: 12.4 });
    same([w.rulerWidth, w.rulerSnap, w.rulerAbove, w.rulerBelow], [200, true, -10, 12]);
    same([normalizeSettings({ rulerWidth: 655 }).rulerWidth, normalizeSettings({ rulerWidth: 9999 }).rulerWidth, normalizeSettings({ rulerDark: 0 }).rulerDark], [660, 2000, 0]);
  });
  test("version 3.1's width (a share of the window) becomes px", () => {
    same([normalizeSettings({ rulerWidth: 1 }).rulerWidth, normalizeSettings({ rulerWidth: 0.5 }).rulerWidth, normalizeSettings({ rulerWidth: 0.3 }).rulerWidth], [2000, 640, 380]);
    same([rulerWidthLabel(2000), rulerWidthLabel(640)], ["Full", "640 px"]);
    same([rulerStyle({}).width, rulerStyle({ rulerWidth: 640 }).width], [Infinity, 640]);
  });
  test("the widest spacing level exists", () => {
    same(normalizeSettings({ spacing: "widest" }).spacing, "widest");
  });
});

const B = (kind, chars) => ({ kind, chars });

group("Sections: cutting a page into solid parts", (test) => {
  test("no blocks, no sections", () => {
    same(makeSections([]), []);
  });
  test("every heading starts a new section", () => {
    const s = makeSections([B("heading", 10), B("text", 300), B("text", 300), B("heading", 10), B("text", 300)]);
    same(s.map((x) => [x.from, x.to]), [[0, 3], [3, 5]]);
  });
  test("a long run of paragraphs is cut at about a minute, between paragraphs", () => {
    const s = makeSections([400, 400, 400, 400, 400, 400].map((c) => B("text", c)));
    same(s.map((x) => [x.from, x.to]), [[0, 3], [3, 6]]);
  });
  test("a section never goes past the maximum if it can be cut", () => {
    const s = makeSections([B("text", 1000), B("text", 1000)]);
    same(s.length, 2);
  });
  test("a short piece at the end joins the one before", () => {
    same(makeSections([B("text", 1000), B("text", 100)]).map((x) => [x.from, x.to]), [[0, 2]]);
  });
  test("headings stay with the text they introduce", () => {
    same(makeSections([B("heading", 20), B("heading", 15), B("text", 500)]).map((x) => [x.from, x.to]), [[0, 3]]);
    same(makeSections([B("text", 500), B("heading", 20)]).map((x) => [x.from, x.to]), [[0, 2]]);
  });
  test("a short first piece joins the next section", () => {
    same(makeSections([B("text", 100), B("heading", 10), B("text", 600)]).map((x) => [x.from, x.to]), [[0, 3]]);
  });
  test("a short section that starts with a heading stays its own topic", () => {
    const s = makeSections([B("text", 600), B("heading", 10), B("text", 150), B("heading", 10), B("text", 600)]);
    same(s.map((x) => [x.from, x.to]), [[0, 1], [1, 3], [3, 5]]);
  });
  test("letters are counted per section", () => {
    same(makeSections([B("heading", 10), B("text", 300)])[0].chars, 310);
  });
  test("a topic that fits in one section is not cut, even past a minute", () => {
    const s = makeSections([B("heading", 10), ...[300, 300, 300, 300].map((c) => B("text", c)), B("heading", 10), B("text", 300)]);
    same(s.map((x) => [x.from, x.to]), [[0, 5], [5, 7]]);
  });
  test("a long topic is cut where the rest no longer fits, leaving no tiny piece", () => {
    const s = makeSections([B("heading", 10), ...new Array(10).fill(300).map((c) => B("text", c))]);
    same(s.map((x) => [x.from, x.to]), [[0, 4], [4, 7], [7, 11]]);
  });
  const H = (level, name) => ({ kind: "heading", level, name });
  const T = (name) => ({ kind: "text", level: 0, name });
  const names = (items) => dropEmptyHeadings(items).map((x) => x.name).join(" ");
  test("a heading with nothing under it is left out (References, once its list is skipped)", () => {
    same(names([H(2, "SeeAlso"), T("a"), H(2, "References"), H(2, "Links"), T("b")]), "SeeAlso a Links b");
  });
  test("a heading followed by a smaller one is kept: the smaller one is its first part", () => {
    same(names([H(2, "History"), H(3, "Early"), T("a")]), "History Early a");
  });
  test("…unless that smaller part is empty too", () => {
    same(names([H(2, "History"), H(3, "Early"), H(2, "Causes"), T("a")]), "Causes a");
  });
  test("a heading at the very end is left out: nothing to read under it", () => {
    same(names([T("a"), H(2, "End")]), "a");
    same(names([H(1, "Title")]), "");
  });
});

const SEC = (chars) => ({ chars });

group("Timeline: a page as one long recording", (test) => {
  test("a sentence takes letters / speed + a short pause", () => {
    same(sentenceSeconds(SEC(140)), 140 / CPS + SENTENCE_PAUSE);
  });
  test("double speed takes half the time", () => {
    same(sentenceSeconds(SEC(140), 2), (140 / CPS + SENTENCE_PAUSE) / 2);
  });
  test("a measured sentence uses its real length", () => {
    same(sentenceSeconds({ chars: 140, measured: 12 }, 2), 6);
  });
  test("a time is found in the right section", () => {
    same(locateTime([10, 20, 30], 25), { section: 1, offset: 15 });
  });
  test("before the start and after the end are kept on the timeline", () => {
    same([locateTime([10, 20], -5), locateTime([10, 20], 99)], [{ section: 0, offset: 0 }, { section: 1, offset: 20 }]);
  });
  test("rewinding 10 s from 3 s into section 2 plays section 1 from 7 s before its end", () => {
    const durations = [40, 30];
    const now = sectionStart(durations, 1) + 3;
    same(locateTime(durations, now - 10), { section: 0, offset: 33 });
  });
  test("an offset is found in the right sentence", () => {
    const sentences = [SEC(70), SEC(140)];
    const first = sentenceSeconds(sentences[0]);
    const at = locateInSentences(sentences, first + 2);
    same(at.sentence, 1);
    ok(Math.abs(at.into - 2) < 1e-9, String(at.into));
  });
  test("seconds into a sentence give about how many letters were said", () => {
    same([charAtTime(SEC(140), 5), charAtTime(SEC(140), 99)], [70, 140]);
  });
  test("speech starts at the beginning of a word", () => {
    same([wordStart("hello big world", 8), wordStart("hello big world", 6), wordStart("hello", 0)], [6, 6, 0]);
  });
  test("times are shown as m:ss", () => {
    same([formatTime(0), formatTime(75.4), formatTime(600)], ["0:00", "1:15", "10:00"]);
  });
  test("the voice's speed is learned gently, ignoring odd measurements", () => {
    same(calibrate(14, 200, 10, 1), 15.8);
    same([calibrate(14, 5, 10, 1), calibrate(14, 200, 0.2, 1), calibrate(14, 2000, 10, 1)], [14, 14, 14]);
  });
  test("a section not yet split into sentences gets a fair guess", () => {
    const guess = guessSeconds(1100);
    ok(guess > 1100 / CPS && guess < 1100 / CPS + 10, String(guess));
  });
});

group("Words: first letters and sound-alikes", (test) => {
  test("first letters of words", () => {
    same(firstLetterOffsets("Hi there, big world", "words"), [0, 3, 10, 14]);
  });
  test("an apostrophe doesn't start a new word: don't", () => {
    same(firstLetterOffsets("I don't know", "words"), [0, 2, 8]);
  });
  test("first letters of sentences (a bracket before the letter is skipped)", () => {
    same(firstLetterOffsets("One here. Two there! (Three)", "sentences"), [0, 10, 22]);
  });
  test("sentence starts agree with read-aloud: after a [1] mark, and not after Dr.", () => {
    same(firstLetterOffsets("It is common.[1] It runs. Dr. Smith came.", "sentences"), [0, 17, 26]);
  });
  test("Russian words count too", () => {
    same(firstLetterOffsets("Привет мир", "words"), [0, 7]);
  });
  test("off gives nothing", () => {
    same(firstLetterOffsets("Hello", "off"), []);
  });
  test("their belongs with there and they're, each with a meaning", () => {
    const g = homophoneGroup("Their");
    same(g.map((x) => x.word), ["there", "their", "they're"]);
    ok(g.every((x) => x.meaning.length > 3), "a meaning is missing");
  });
  test("a word with no sound-alike gives null", () => {
    same(homophoneGroup("elephant"), null);
  });
});

group("Version 3.2: the band, the word, following, jumping", (test) => {
  const look = (s) => rulerStyle(s);
  test("one line: the band covers that line's own space and ends where the next line's begins", () => {
    const box = rulerBox({ top: 100, height: 24, pitch: 36 }, look({ rulerLines: 1 }));
    same([box.top, box.height], [94, 36]);   // half the 12 px gap above, half below
    ok(box.top + box.height <= 136 - 6, "ends 6 px before the next line's letters (at 136)");
  });
  test("more lines add whole line spacings", () => {
    same(rulerBox({ top: 100, height: 24, pitch: 36 }, look({ rulerLines: 3 })).height, 108);
  });
  test("above and below move each edge on its own", () => {
    const a = rulerBox({ top: 100, height: 24, pitch: 36 }, look({ rulerLines: 1, rulerAbove: 10, rulerBelow: -2 }));
    same([a.top, a.top + a.height], [84, 128]);
    same(rulerBox({ top: 0, height: 10, pitch: 10 }, look({ rulerLines: 1, rulerAbove: -10, rulerBelow: -10 })).height, 4);   // never less than 4 px
  });
  test("tight lines (no gap): the band is just the letters", () => {
    same(rulerBox({ top: 50, height: 20, pitch: 18 }, look({ rulerLines: 1 })), { top: 50, height: 20 });
  });
  test("new defaults: word highlight on, Alt + click jumps, shade 55 %, full width", () => {
    const s = normalizeSettings(undefined);
    same([s.highlightWord, s.jumpKey, s.jumpMouse, s.rulerDark, s.rulerWidth, s.rulerAbove, s.rulerBelow], [true, "alt", "click", 0.55, 2000, 0, 0]);
    same([s.playerRight, s.playerBottom, s.playerMin], [16, 16, false]);
    same([normalizeSettings({ playerRight: -5, playerBottom: 99999 }).playerRight, normalizeSettings({ playerBottom: 99999 }).playerBottom], [0, 4000]);
    same([normalizeSettings({ jumpKey: "meta" }).jumpKey, normalizeSettings({ jumpMouse: "right" }).jumpMouse], ["alt", "click"]);
  });
  test("alignWords finds each spoken word in the page's sentence", () => {
    const original = "Dyslexia is common.[1] It affects  reading, writing.";
    const spoken = speakable(original);   // "Dyslexia is common. It affects reading, writing."
    const words = alignWords(original, spoken);
    same(words.map((w) => original.slice(w.start, w.end)).join("|"), "Dyslexia|is|common|It|affects|reading|writing");
    same(spoken.slice(words[4].spoken, words[4].spoken + 7), "affects");
  });
  test("alignWords from the middle of a sentence", () => {
    const original = "One two three four.";
    const words = alignWords(original, speakable(original.slice(8)), 8);
    same(words.map((w) => original.slice(w.start, w.end)), ["three", "four"]);
    same(words[0].start, 8);
  });
  test("wordAtSpoken: the last word that has started", () => {
    const words = alignWords("Hello big world", "Hello big world");
    same([wordAtSpoken(words, 0).start, wordAtSpoken(words, 7).start, wordAtSpoken(words, 99).start], [0, 6, 10]);
    same(wordAtSpoken([], 3), null);
  });
  test("following: no scrolling while the words are in the middle of the window", () => {
    same(followDelta(300, 330, 1000), 0);
    same(followDelta(800, 830, 1000), 500);    // low: brought up to 30 %
    same(followDelta(50, 80, 1000), -250);     // high: brought down to 30 %
  });
  test("following glides: slow start, slow end, 0.4 to 0.9 s", () => {
    same([easeInOut(0), easeInOut(0.5), easeInOut(1)], [0, 0.5, 1]);
    ok(easeInOut(0.1) < 0.1 && easeInOut(0.9) > 0.9, "gentle at both ends");
    same([scrollDuration(10), scrollDuration(-2000)], [400, 900]);
  });
  test("jump to a word: the key and the click must both match", () => {
    const s = (jumpKey, jumpMouse = "click") => ({ jumpKey, jumpMouse });
    const e = (type, keys = {}, button = 0) => ({ type, button, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, ...keys });
    ok(isJumpEvent(e("click", { altKey: true }), s("alt")), "Alt + click");
    ok(!isJumpEvent(e("click"), s("alt")), "a plain click is not a jump");
    ok(!isJumpEvent(e("click", { altKey: true }), s("off")), "off");
    ok(isJumpEvent(e("click", { metaKey: true }), s("ctrl")), "Command counts as Ctrl on a Mac");
    ok(isJumpEvent(e("click"), s("none")) && !isJumpEvent(e("click", { shiftKey: true }), s("none")), "no key: a plain click only");
    ok(isJumpEvent(e("dblclick", { shiftKey: true }), s("shift", "double")) && !isJumpEvent(e("click", { shiftKey: true }), s("shift", "double")), "double-click");
    ok(isJumpEvent(e("auxclick", { altKey: true }, 1), s("alt", "middle")) && !isJumpEvent(e("click", { altKey: true }), s("alt", "middle")), "middle click");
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
