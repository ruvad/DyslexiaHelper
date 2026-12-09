# Dyslexia Helper

A Chrome extension that helps high-school students with dyslexia read long web
articles for school research. One switch turns any page into an easy-read page.
Read-aloud plays the page in parts of about a minute and marks each word as it is
said, with keys to pause and jump back from any app (and Alt + click to jump to a word). A spelling helper finds the word you meant from how it sounds,
and a speed test finds the look you read best with.

**Testing it?** See [TESTER-GUIDE.md](TESTER-GUIDE.md): how to install it and what to try.

## What it does

Every part has its own switch. The popup has the main ones; the settings page
has all of them, each with a symbol and a few words. Changes show on open pages at once.

- **Three reading modes**
  - **Basic**: the page's own text, made easier to read (the parts below).
  - **Extra**: also hides menus, sidebars, ads and footers, and centres the article.
  - **Full**: opens the article in a redesigned reading tab, with your settings and
    the player (built on Mozilla's Readability, the engine of Firefox's Reader View).
- **Easy-read** parts on any website. Pictures and the page layout stay where they are.
  - Bigger text (16–32 px)
  - Spacing: wider letters, words and lines, growing together (Wide, Wider or Widest)
  - First letters: the first letter of every word, or of every sentence, in colour (off at first)
  - Font: Verdana, Arial, Comic Sans or OpenDyslexic
  - Background: cream, peach, yellow, mint or dark
  - Short lines (about 60 characters), no italics, left-aligned text, stop animations
- **Read-aloud**: a small player on every page. Select text and press ▶, press the
  ▶ beside any paragraph, press "read all", or press ▶ and click a paragraph.
  - **Parts.** The page is read in parts of about a minute: a heading and what
    follows it, with long topics cut between paragraphs. A bar above the part you
    hear has ▶/⏸, an **Autoplay** switch (on: the next part plays by itself; off:
    it waits for ▶), a **Follow** switch (scrolling along on or off), a **speed
    slider** (0.5×–1.3×; faster browser voices became hard to understand in testing)
    and the time on the whole page, like `3:10 / 14:05`.
  - **The word being said** is highlighted brighter, inside the highlighted sentence.
    Most voices on the computer report each word as they say it; for voices that
    don't (Chrome's online Google voices), the word is worked out from the time.
  - **Jump to a word**: hold **Alt** and click any word in what is being read: the
    voice goes on from that word. If nothing is playing, it starts reading the page
    from there. The key (Alt, Ctrl, Shift or none) and the click (click, double-click
    or middle click) can be changed in Settings → Keys. Holding the key underlines
    the word under the mouse.
  - **Jumps.** Back and forward jump 5, 10, 15 or 30 seconds (10 at first), across
    parts, as if the page were one recording: 3 seconds into a part, "back 10 s"
    plays the part before from 7 seconds before its end. The part before, the one
    you hear and the next are kept ready; the others are let go.
  - **Keys that work from any app** (you can change them at `chrome://extensions/shortcuts`):
    `Ctrl+Shift+7` back, `Ctrl+Shift+8` play/pause, `Ctrl+Shift+9` forward.
  - **On/off keys** (while Chrome is in front): `Ctrl+Shift+6` switches line focus on
    or off; read-aloud's on/off key has no key at first (Chrome lets an extension
    suggest only four) — pick one at `chrome://extensions/shortcuts`.
  - **The player** can be moved: drag its grip (the dots on its left), or focus the grip
    and use the arrow keys. It stays where you put it, on every page. The ⌄ button
    hides it as one small round button (the bar above the part hides too); reading
    and the keys go on. Click the round button to bring it back.
  - **Right-click → Read aloud** reads the selected text, or what is written in a text box.
  - A voice for each language: every sentence is read in its own language. Online
    voices are labelled. In Microsoft Edge the extension also gets Edge's natural voices.
  - Highlight the sentence being read. **Follow along** scrolls gently: only when the
    words being read leave the middle of the window, gliding them back to a third of
    the way down. If you scroll yourself, it waits 4 seconds. "Calm" (or the computer's
    reduce-motion setting) makes it jump instead of glide; Follow off never scrolls.
  - Not read: menus, sidebars, footers, reference marks like [1], lists of
    references and footnotes, and Wikipedia's fact boxes.
- **Line focus**: the page goes darker except a band over the line you read.
  - The band is measured from the real text: one line covers that line's own space,
    up to halfway to the lines above and below, so it never reaches the next line's
    letters. **Lines** (1–5) adds whole lines.
  - **Above** and **Below** (−10 to +40 px) move the top and the bottom edge on their own.
  - **Width** in px (200 px to the full window), centred on the mouse; the sides of
    the band's row are shaded too.
  - **Shade**: how dark the page outside the band is (0–95 %). Also in the popup.
  - **Snap** (on by default): the band sits on the text line nearest the mouse, so it
    doesn't wobble. While read-aloud speaks, the band follows the line of the word being said.
  - Brightness inside the band, and the shade's colour (black, navy, sepia, green).
  - The settings page has a live preview of all of these.
- **Spelling helper**: type a word the way it sounds ("becos", "fone", "shud") in
  the popup, or select a word on a page and right-click → Spelling help.
  Words that sound the same (there / their / they're) come first, each with what
  it means. Suggestions come from how words *sound* as well as how they're spelled,
  and each one can be heard. Works offline.
- **Typing check** (off at first): after you type a word in a text box, a small
  tip offers the spelling you probably meant. "Use" puts it in; nothing changes by itself.
- **Reading-speed test**: four short texts in four looks, one question each. It shows
  words per minute, says honestly whether a difference is real or may be chance,
  and can switch you to your fastest look. Settings → Progress shows your results over time.
- **Audio guide**: right after installing, a welcome page speaks a one-minute tour
  (in English, or in Russian if Chrome is in Russian). Settings → Help plays it again.

The popup, the settings page and the player work with a keyboard and a screen
reader, and every background tint passes WCAG contrast checks (text 7:1 or more).

## Try it

1. Download this folder (on GitHub: **Code → Download ZIP**, then unzip it).
2. Open `chrome://extensions` and switch on **Developer mode** (top right).
3. Click **Load unpacked** and choose the folder that has `manifest.json` in it.
4. The welcome page opens and the audio guide starts. Pin Dyslexia Helper to the toolbar.

Tabs that were open before installing need one reload. Chrome doesn't allow
extensions on its own pages (like `chrome://` pages or the Web Store).

## Honest limits

- **Times are estimates.** Browser voices don't say how long their audio is, so
  the time and the jumps are worked out from the length of the text (about 14
  letters a second at 1×). They get more exact as you listen, and a jump always
  starts at the beginning of a word.
- **One click first.** Chrome lets a page talk only after you have clicked or typed
  in it once. Until then ▶ shows where it will start and asks for one click.
- **The word highlight** is exact with voices that report words (most voices on the
  computer, Edge's natural voices); with Chrome's online Google voices it is worked out
  from the time and can be a word or two early or late.
- **Jump to a word** with Alt: on a Mac that is the Option key. Ctrl + click on a Mac is
  a right-click, so pick Alt or Shift there.
- **Keys.** Chrome leaves a key unset if another extension already uses it, and on
  some Windows computers `Ctrl+Shift` may also switch the keyboard language. Either way,
  pick other keys at `chrome://extensions/shortcuts` (Settings → Keys has a button).
- **Brightness** inside the line-focus band can't make a white page whiter: it shows
  on cream, coloured and dark backgrounds.
- **First letters** change colour, not boldness (Chrome's highlighting can't change
  the weight of a letter). On very long pages only the first 30,000 words get them.
- **English only** for the spelling helper and the typing check. The typing check
  works in plain text boxes, not in editors like Google Docs.
- **Not on PDFs or inside Google Docs.** PDFs open in Chrome's own viewer, where
  extensions can't run, and Google Docs draws its text in its own way.
- **The Russian audio guide** needs a Russian voice on the computer. Without one the
  guide uses English and says why.
- **Tested how:** the logic has 170+ checks in `tests/tests.html`. The pages were
  also tested in headless Chrome on Windows with a fake browser API (600 checks,
  on test pages and on a saved copy of Wikipedia's "Dyslexia" article; that test
  kit is not in this repository). Short checks in a real browser (Microsoft Edge
  on Windows): the extension loads, the welcome page opens and its guide speaks,
  read-aloud reads with a real voice, the word highlight follows that voice word by
  word, Alt + click on a word jumps there, and the keys (including `Ctrl+Shift+6`)
  are assigned. One tester has tried version 3.1. Not yet tested: dragging the player
  with a real mouse, long pages with real voices (how exact the jumps feel), or a Mac.

## Why these defaults

- **Bigger text and wider character spacing** made people with dyslexia read
  faster in an eye-tracking study of 92 readers (Rello & Baeza-Yates, 2015).
- **Letter and word spacing grow together**: wider letters without wider words
  slowed reading (Galliussi et al., 2020).
- **A plain font is the default.** "Dyslexia fonts" such as OpenDyslexic showed
  no consistent benefit in a meta-analysis of 15 studies (Azzarello et al., 2026),
  so OpenDyslexic is offered as a choice, not forced.
- **Background colour** helps some readers and not others (Jakovljević et al., 2021),
  so it is a setting.
- **First letters are off at first.** A similar idea, "Bionic Reading" (the first
  half of every word in bold), did not make reading faster in three studies
  (Snell, 2024; Spear et al., 2025; Zhang et al., 2026). Colouring one letter is a
  lighter mark, but it isn't proven either, so it is a choice.
- **Parts of about a minute** with Autoplay on: the page plays on like one recording,
  but you always know where you are, and pausing or jumping back never loses more
  than a short part.

## Sources

- Rello, L., & Baeza-Yates, R. (2015). How to present more readable text for people with dyslexia. *Universal Access in the Information Society.*
- Galliussi, J., et al. (2020). Inter-letter spacing, inter-word spacing, and font with dyslexia-friendly features. *Annals of Dyslexia.*
- Azzarello, C. B., et al. (2026). Does font improve reading in dyslexic children? A meta-analysis. *Annals of Dyslexia.*
- Wery, J., & Diliberto, J. (2016). The effect of a specialized dyslexia font, OpenDyslexic, on reading rate and accuracy. *Annals of Dyslexia.*
- Jakovljević, T., et al. (2021). Colour modifications in text background and overlay during reading in children with and without dyslexia. *Brain Sciences.*
- Snell, J. (2024). No, Bionic Reading does not work. *Acta Psychologica.*
- Spear, A. I., et al. (2025). To boldly go where no text has gone before: The effects of boldface letters on eye movements in reading. *Attention, Perception, & Psychophysics.*
- Zhang, N., et al. (2026). Bionic Reading in L2 academic contexts: An eye-tracking study. *Acta Psychologica.*

## Privacy

Settings are stored with `chrome.storage.sync` (in your browser, and in your
Google account if Chrome sync is on). Speed-test results stay on this computer.
The spelling helper, the typing check and Full mode work offline: the word list is
inside the extension. To send the keys to the right tab, the extension remembers
which tab is reading, in memory that Chrome clears when it closes. Read-aloud and the
audio guide use the browser's voices: voices marked "online" (Google's, or Edge's
natural voices) send the text being read to Google or Microsoft to be spoken;
voices marked "on this computer" don't.

## Files

| File | What it does |
|---|---|
| `manifest.json` | Tells Chrome what the extension is, which files to run and the keys |
| `src/settings.js` | The settings and how they become page styles (pure functions) |
| `src/content.js` | Runs inside every page: marks `<html>`, starts the other parts, answers messages |
| `src/easy-read.css` | The easy-read styles, one rule group per part, plus Extra mode |
| `src/sentences.js` | Splits text into sentences for read-aloud |
| `src/reading.js` | Pure read-aloud helpers: what to say, where each sentence is, which voice |
| `src/sections.js` | Cuts a page into parts of about a minute (pure, tested) |
| `src/timeline.js` | The page as one recording: lengths, times and jumps (pure, tested) |
| `src/words.js` | Where words and sentences start, and words that sound the same (pure, tested) |
| `src/read-aloud.js` | The player, the bar above the part being read, and the ▶ beside paragraphs |
| `src/first-letters.js` | Colours first letters without changing the page's HTML |
| `src/typing-check.js` | The spelling tip under text boxes |
| `src/declutter.js` | Extra mode: finds the article and hides everything around it |
| `src/full-mode.js` | Full mode, page side: takes the article out with Readability |
| `src/spelling.js` | The spelling helper's brain: sound codes, distance, suggestions |
| `src/spell-bubble.js` | The right-click spelling bubble on pages |
| `src/speed.js` | The speed test's maths: words per minute and the verdict |
| `src/background.js` | Background script: right-click menu, keys, suggestions, the reading tab, the welcome page |
| `src/ruler.js` | Line focus |
| `popup/` | The toolbar popup: Reading, Spelling and Speed test tabs |
| `options/` | The settings page |
| `welcome/` | The welcome page and its audio guide |
| `reader/` | The full reading tab |
| `test/` | The reading-speed test page and its passages |
| `tests/tests.html` | Open it in Chrome to run the tests |
| `data/words.txt` | 44,393 English words from SCOWL (`data/SCOWL-LICENSE.txt`) |
| `lib/Readability.js` | Mozilla Readability 0.6.0, Apache License 2.0 (`lib/READABILITY-LICENSE.md`) |
| `fonts/` | OpenDyslexic, under the SIL Open Font License (`fonts/OFL.txt`) |
