# Design — SOPHIA website

Map: [README.md](README.md). Rules: [WORKING_RULES.md](WORKING_RULES.md). The look lives in `css/styles.css`; its first lines (the `:root` variables) are the **source of truth** for colours and fonts.

## The look in a sentence

Calm, serious and light: ghost-white pages, **one blue** for text and bands, champagne gold as the only accent, the association's own logo as the centrepiece, a slowly turning measuring instrument as quiet decoration.

## Colours (one blue, no others)

| Variable | Value | Used for |
|----------|-------|----------|
| `--blue` | `#093f6d` | All text, headings, menu bar, buttons, labels, the Principle band, the footer, thin lines. A step darker than the logo's own blue `#0a4a7f` (the owner asked for that) |
| `--white` | `#fefffa` | Page background, text on blue |
| `--gold` | `#dfc590` (champagne gold) | Small labels, number squares, button fill, highlighter stripes, the line under the header, the highlighted letters in the footer |
| `--beige` | `#eadab5` | One calm band: Get Involved |
| `--on-dark-muted` | `#d3dfeb` | Paragraph text on the blue band |
| `--error` | `#8a1c1c` | Form errors only |

`tests/site.test.js` fails if the stylesheet uses a colour outside this list. Contrast: blue on white and white on blue about 10.8:1, blue on champagne about 6.5:1 (all above the AA minimum of 4.5:1).

## Type

- **Manrope** (sans) for body, menu, buttons and labels; **Source Serif 4** (serif, upright only) for headings and the aim paragraph. Both from Google Fonts; weights are limited to what the font link requests (see `index.html`).
- Body 17 px, header menu 16 px capitals (12.5 px was too small for the owner), large lead text up to 1.6 rem, the Principle title up to 4.8 rem.

## Decisions the owner made — do not undo

- **One blue.** Navy plus a lighter blue looked like "different blues" and was rejected; the near-black navy `#092742` was "too dark" on buttons.
- **No neon green**, no terracotta/olive/teal palettes, nothing that "looks like a bank". Champagne gold, not the stronger logo gold.
- **The real logo** is used as supplied (cut out, unchanged shape and colours). Light (reversed) versions exist only for dark backgrounds, with the owner's approval ([manual/branding-and-assets.md](manual/branding-and-assets.md)).
- **Header:** a blue bar with white menu and a champagne line, because a white header blended into the page below. The small logo shows in it only after the big hero logo has scrolled away; **never two logos at once**.
- **Hero:** the big logo, directly under it **what SOPHIA stands for** on one line as wide as the logo (two lines on phone; owner, 2027-01-02), then the newest articles and **Our Aim** (2026-12-25), and the original "observation instrument" behind (rings, ticks, a champagne dot). The head drawing, the gear dial, a radar sweep and a list of other options were tried and rejected. The line "Understanding what AI means for people and society", its short text and the buttons "Get Involved" and "Learn More" were removed.
- **Articles** (2026-12-25): the three newest must be visible on opening the page **without scrolling or clicking**. They sit on the left, under the logo and the full name and as wide as the logo, before Our Aim: three columns on desktop and tablet, a short list on phone. **No box and no background**, so the turning instrument is never covered (a white panel to the right of the logo was tried and rejected because it hid the design); a soft white glow keeps the small letters clear of its lines. The fuller section (date, title, summary, small picture on the right; on phone the picture is above the text) sits between Objectives and Get Involved, white with a thin line on top. An article published somewhere else shows date, source and author on one small line, the title, a very short summary and a champagne button with the owner's words **Read Full Article...** (not in capitals); the whole row opens the original. A small note on whose articles these are stands under the title of the section and of the list; our own articles are marked SOPHIA (2027-01-02).
- **Our Aim** is one paragraph on the left, under the newest articles. It starts with **The aim of the Association**, semi-bold and marked with a champagne stripe, so the aim is easy to spot; the opening "SOPHIA stands for …" with the marked name was removed when the full name moved under the logo (2027-01-02). Its label "Our Aim" and title "Evidence-based understanding of AI's impact" were removed (2026-12-25).
- **Principle of SOPHIA:** "Wisdom" is replaced by SOPHIA everywhere (menu, title, paragraph). The big title "The Principle of SOPHIA" (SOPHIA in gold) is on the left, its capitals level with the first line of the two paragraphs stacked on the right (20 px there on desktop, 18 px on tablet and phone). The small label and the large quote "SOPHIA is rooted in truth…" were removed (2026-12-25); the first paragraph says the same.
- **Footer:** blue; small light eye beside the full name; the six letters that spell S-O-P-H-I-A in bold champagne; no wordmark logo; the Computevo line on the right.
- **Labels and number squares** are champagne with a thin blue outline (so they read on white).
- **Article pages:** ghost white, a narrow column (720 px of text), serif title, text 18 px, the picture under the title at the full width of the text with a small caption, quotes with a champagne line, links underlined in champagne; the small logo always shows in the header.
- **Get Involved:** beige band; paragraph under the heading; the contact form in a white card.
- English only; no Greek decoration; the owner's wording is kept.

## Layout rules

- Content width 1200 px; sections have generous space; below 960 px two-column layouts stack; below 1000 px the menu folds into a button (blue panel, white links, champagne line); below 720 px the phone rules apply.
- Fade-in on scroll and a hero entrance; `prefers-reduced-motion` switches all of it off.
- Every interactive element has a visible focus ring (blue; champagne on blue).

## Before showing the owner

1. Look at desktop (about 1440), tablet (about 820) and phone (375) widths; no sideways scrolling. The three newest articles fit the first screen also at 1366x625 and 375x667, with long newspaper titles; on shorter phones the third may need a little scrolling.
2. The console is free of errors (a failed test message to the local server is expected).
3. Only the agreed colours; one blue; text readable; header and footer correct.
4. Say what was and was not looked at.
