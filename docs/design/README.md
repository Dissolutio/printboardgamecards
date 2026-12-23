# UI design reference (phone first, 2026-12-23)

The owner approved this design. It replaces the earlier four-screen design (Start, Workspace, Editor, Preview).

- `screens/*.png` are the pictures to match. Phone pictures are 390 x 844. Desktop pictures are reduced from 1440 x 900.
- `mockups/*.dc.html` are the source markup. They do not open directly in a browser. `Main.dc.html` holds every phone screen and `Desktop.dc.html` holds the computer screens. The other files only pick one state. Read them for exact spacing, sizes and colors.
- Cards, pictures and numbers in the mockups are samples. Use real data.
- Follow `docs/ui-copy-guide.md` for text.

## Principles

1. **Design on the phone first.** Then use the extra room on a computer.
2. **Everything is above the fold.** The page itself never scrolls at 390 x 844 or 1440 x 900. Only the card grid, or the middle of a dialog, may scroll when its content is too large.
3. **The deck is the screen.** A person sees every card at once.
4. **The card is the button.** Tap a card to work on it.
5. **Making cards and printing cards are separate jobs.** Each has its own dialog.
6. **Show, then tell.** Prefer a picture and a number to a sentence.

## Deck screen

There is no Start screen. A new user sees one empty card.

- **Header:** menu, deck name with the card count, undo, settings (gear). On a computer: also redo, the Fronts and Backs switch, and the Print button with the sheet count.
- **Fronts and Backs switch:** changes the side that every card in the grid shows.
- **Grid:** the tile size comes from the number of cards and the room available, so the whole deck fits. 52 cards use 7 columns on a 390 x 844 phone and 13 columns at 1440 x 900. A tile is never narrower than 44 px. A deck too large for that scrolls inside the grid while the header and footer stay in place. The last tile adds a card.
- **Footer (phone):** sheet count, then either what is missing ("3 cards need a front") or "Ready to print", then Print. Print is off when no card has a front.
- **New deck only:** "Tap the card to add your picture" and a button "Or start with a 52-card deck".

## Empty card

Never a white rectangle. Dark fill, a border, and one large question mark, all in the same see-through purple. An empty **front** also has a small question mark in the top left corner and one turned upside down in the bottom right corner. An empty **back** has a thin inner frame and no corner marks. Use the same drawing in the grid and in the card dialog.

## Card dialog

Full screen on phones, centered on a computer. Step 1 is the front, step 2 is the back, then Done.

- Header: close, previous, "Card 5 of 52", next, and a menu with Duplicate and Delete.
- Empty side: the empty card, "Choose front picture" and "Use a plain color".
- Side with a picture: the picture with a dashed cut line, a sharpness message, Zoom, Fill card, Edge color, Replace. Footer: copies, then "Next: back" or "Done".
- On the back, when the deck has more than one card: "Use this back on every card".
- It saves the same data as before: original image, crop, processed image, background, bleed mode, bleed color, copies.

## Print dialog

Three steps. The page drawing and the sheet count stay in view and change with each choice.

1. **How will you cut?** Print two sides and cut by hand (the default), print one side then cut and glue, or cut with a machine. Machine cutting shows "Coming later" and cannot be chosen until the app really makes a cut file.
2. **Get your printer ready.** Paper, the two settings to choose in the print window, and "Align" for two-sided printing.
3. **Your pages.** Every page as a small drawing, a warning about cards that will not print, and Download PDF.

## New 52-card deck dialog

A live front and back, the back design, its colors, Border, Add 2 Jokers, and one button that names the result ("Make 52 cards").

## Menu and settings

- Menu: New empty deck, New 52-card deck, Open project file, Save project file. Printer tools: Align my printer, Fix a PDF I already have, How printing works. On phones, Redo is here too.
- Settings (gear): card size and paper.

## Tokens

| Token | Value |
| --- | --- |
| Page background | `#10141c` |
| Panel | `#181e29` |
| Panel raised | `#1f2633` |
| Footer bar | `#141922` |
| Backdrop behind dialog | `#0a0d13` |
| Border | `#2c3547` |
| Text | `#e8ecf4` |
| Muted text | `#a3adc2` |
| Accent (primary button, text `#fff`) | `#6a48f5` |
| Accent outline and focus | `#8f7bff` |
| Link and big numbers | `#b9acff` |
| Success | `#4ade80` (dot), pill `#12372a` on `#7ee2a8` |
| Destructive text and border | `#ff7aa2`, `#5b2a3d` |
| Card paper in thumbnails | `#f6f4ee` |
| Empty card fill | `#1b2130` |
| Empty card border and question marks | `rgba(185,172,255,.55)` |
| Outline button border, dashed border | `#55617a` |
| Attention text (something is missing) | `#ffd978` |
| Font | IBM Plex Sans 400, 500, 600, 700, with `system-ui` fallback |
| Radii | buttons 8 px, tiles 10 px, panels 14 px, dialog 16 px |

Every tap target is at least 44 px high. Keep visible focus rings (`#8f7bff`).

## Confirm before overwriting work

Use one reusable confirm dialog (not `window.confirm`). It has a title, a plain sentence saying what will be lost, a primary button naming the action ("Replace every back"), and Cancel. Cancel is focused first. Escape cancels.

Ask for confirmation before:

- "Use this back for every card" (and "Change every back").
- Making a new deck while cards exist.
- Opening a project file or restoring while the current deck has cards or unsaved changes.
- Discarding the saved last project.
- Deleting a card, deleting a printer profile, or removing an image that is used on more than one card.
- Any other action that changes or removes more than one card at once.

Do not ask for single-card edits. Those save as you work.

## Behavior notes

- Numbers come from the layout functions (`summarizePrint`, `previewPages`, `calculateGrid`, `calculateTightGrid`). Never type them in.
- Print and glue prints fronts and backs as separate pieces, so 52 cards make 104 pieces. At 8 pieces per page that is 13 sheets, the same paper as two-sided printing.
- The page drawings use the same layout as the PDF.
