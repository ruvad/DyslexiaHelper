# Dyslexia Helper: guide for testers

Thank you for testing! Dyslexia Helper is a Chrome extension that makes web
pages easier to read and reads them aloud. It takes about **25 minutes** to try.

You need: **Google Chrome** on your own computer. School computers often block
step 2 below; a home computer is best.

## 1. Download

Choose one:

- **From GitHub:** open <https://github.com/ruvad/DyslexiaHelper>, click the green
  **Code** button, then **Download ZIP**.
- **From a file:** use the zip file you were sent.

Then unzip it. On Windows: right-click the zip → **Extract All** → **Extract**.
Keep the unzipped folder in an ordinary place, like Downloads or Documents, and
don't delete it: Chrome runs the extension from that folder.

## 2. Install (2 minutes)

1. Open Chrome. Type `chrome://extensions` in the address bar and press Enter.
2. Switch on **Developer mode** (top right).
3. Click **Load unpacked**.
4. Choose the folder that has `manifest.json` in it.
   If Chrome says the manifest is missing, open the folder one level deeper and choose that one.
5. A welcome page opens and **starts talking**: that is the audio guide.
6. Pin the icon: click the puzzle piece at the top right of Chrome, then the pin next to Dyslexia Helper.

Tabs that were already open need a reload (press **F5**).

## 3. What to try

Use a long article: a Wikipedia page or a news story. Tick what works.

- [ ] **Easy read.** Click the icon → switch on **Easy read**. Is the page easier to read? Try **Basic** and **Extra**.
- [ ] **Listen.** Press ▶ in the player at the bottom right, then click a paragraph.
  Does it start there? Does the yellow highlight follow the voice? Is the word being
  said marked in a stronger colour, at the right moment?
- [ ] **Parts.** The page is read in parts. The bar at the top of the part has
  pause, **Auto**, **Follow** (scrolling) and a speed slider. Try them. With Auto off,
  does it stop when the part ends? Does the page scroll smoothly? With Follow off, does it stay still?
- [ ] **Jump to a word.** While it reads, hold `Alt` and click a word further down.
  Does the voice go on from that word? (Mac: `Option`.)
- [ ] **Move and hide the player.** Drag the dots on its left side. Press the down-arrow button
  at its right end to hide it, then the round button to bring it back. Does it stay where you put it on other pages?
- [ ] **Keys.** While it reads, open another program and press `Ctrl+Shift+8`
  (pause), `Ctrl+Shift+7` (back) and `Ctrl+Shift+9` (forward). In Chrome, `Ctrl+Shift+6`
  switches line focus on and off. On a Mac: `Command` instead of `Ctrl`.
- [ ] **Back into the last part.** Just after a new part starts, press back. Does it play the end of the part before?
- [ ] **Settings.** Click the icon, then the **All settings** button at the top (three sliders). Is everything easy to find?
- [ ] **Line focus.** In Settings, switch on **Line focus**. With **Lines** at 1, does the
  band cover only the line you read? Try **Width**, **Shade** and **Snap**, and under
  More: **Above** and **Below**. Does the preview help?
- [ ] **First letters.** Settings → Page → First letters → **Words**. Helpful, or too busy?
- [ ] **Spelling.** Select a word on a page, right-click → **Spelling help**. In the
  popup's Spelling tab, type `becos`, then `there`.
- [ ] **Read aloud from the menu.** Select some text, right-click → **Read aloud**.
- [ ] **Typing check.** Settings → switch on **Typing check**. In a search box, type `becos` and a space. Does a tip appear?
- [ ] **Speed test** (5 minutes). Popup → **Speed test** tab. Then see Settings → Progress.

![The bar at the top of the part being read, and the player at the bottom right](docs/images/reading-bar.png)

![The settings page](docs/images/settings.png)

## 4. Already known (no need to report)

- The first time, **click the page once** before pressing ▶. Chrome asks for this.
- Times and jumps are estimates. A jump can land a few words early or late.
- With Chrome's online "Google" voices the marked word is worked out from the time, so
  it can be a word early or late. Voices on the computer mark it exactly.
- It doesn't work on **PDFs** or inside **Google Docs**.
- Spelling help knows **English** words only.
- Brightness in Line focus only shows on coloured pages, not white ones.
- If a key does nothing, another program may use it. Change it at `chrome://extensions/shortcuts`.

## 5. How to report

For each problem, write down:

1. **What you did** (the steps)
2. **What you expected**
3. **What happened**
4. **The page** (copy the link)
5. **A screenshot**, if you can (Windows: `Win+Shift+S`, Mac: `Command+Shift+4`)

And three questions:

- Which part helped you most?
- What was confusing?
- What would you change?

Send your notes to the person who gave you this guide, or open an issue at
<https://github.com/ruvad/DyslexiaHelper/issues> (needs a GitHub account).

## 6. Privacy and removing it

- The extension collects **no data** about you.
- Voices marked **online** send the text being read to Google or Microsoft to be
  spoken. Voices marked "on this computer" don't.
- To remove it: `chrome://extensions` → Dyslexia Helper → **Remove**. Its settings go with it.
