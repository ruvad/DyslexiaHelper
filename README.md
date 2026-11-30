# Dyslexia Helper

A Chrome extension that helps high-school students with dyslexia read long web
articles for school research. One switch turns any page into an easy-read page,
and read-aloud reads it to you, one sentence at a time.

## What it does

Every part has its own on/off switch in the popup, and changes show on open
pages at once.

- **Easy-read** on any website. Pictures and the page layout stay where they are.
  - Bigger text (16–32 px)
  - Spacing: wider letters, words and lines, growing together (Wide or Wider)
  - Font: Verdana, Arial, Comic Sans or OpenDyslexic
  - Background: cream, peach, yellow, mint or dark
  - Short lines (about 60 characters)
  - No italics (emphasis becomes bold)
  - Left-aligned text (no justified "rivers" of space)
  - Stop animations
- **Read-aloud**: a small player on every page. Select text and press ▶, or
  press ▶ and click a paragraph to read from there to the end (Enter = from the
  top, Esc = cancel).
  - Back and forward by sentence, pause, stop, speed 0.5×–2×, a choice of voice
  - Highlight the sentence being read
  - Follow along: the page scrolls to keep the sentence in view
  - Reference marks like [1] are skipped in speech
- **Reading ruler**: a clear band follows the mouse and dims the rest of the page.

The popup and the player work with a keyboard and a screen reader, and every
background tint passes WCAG contrast checks (text 7:1 or more).

## Try it

1. Download or clone this folder.
2. Open `chrome://extensions` and switch on **Developer mode** (top right).
3. Click **Load unpacked** and choose this folder.
4. Pin Dyslexia Helper to the toolbar, open an article and switch on **Easy-read**.

Tabs that were open before installing need one reload. Chrome doesn't allow
extensions on its own pages (like `chrome://` pages or the Web Store).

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

## Sources

- Rello, L., & Baeza-Yates, R. (2015). How to present more readable text for people with dyslexia. *Universal Access in the Information Society.*
- Galliussi, J., et al. (2020). Inter-letter spacing, inter-word spacing, and font with dyslexia-friendly features. *Annals of Dyslexia.*
- Azzarello, C. B., et al. (2026). Does font improve reading in dyslexic children? A meta-analysis. *Annals of Dyslexia.*
- Wery, J., & Diliberto, J. (2016). The effect of a specialized dyslexia font, OpenDyslexic, on reading rate and accuracy. *Annals of Dyslexia.*
- Jakovljević, T., et al. (2021). Colour modifications in text background and overlay during reading in children with and without dyslexia. *Brain Sciences.*

## Privacy

Settings are stored with `chrome.storage.sync` (in your browser, and in your
Google account if Chrome sync is on). Nothing is sent anywhere else.

## Files

| File | What it does |
|---|---|
| `manifest.json` | Tells Chrome what the extension is and which files to run |
| `src/settings.js` | The settings and how they become page styles (pure functions) |
| `src/content.js` | Runs inside every page: marks `<html>` and starts the player and ruler |
| `src/easy-read.css` | The easy-read styles, one rule group per part |
| `src/sentences.js` | Splits text into sentences for read-aloud |
| `src/reading.js` | Pure read-aloud helpers: what to say, where each sentence is |
| `src/read-aloud.js` | The player: speaks sentence by sentence, highlights, follows |
| `src/ruler.js` | The reading ruler |
| `popup/` | The toolbar popup with the settings |
| `tests/tests.html` | Open it in Chrome to run the tests |
| `fonts/` | OpenDyslexic, under the SIL Open Font License (`fonts/OFL.txt`) |
