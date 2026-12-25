# Articles — SOPHIA website

Back to [MANUAL.md](../MANUAL.md) and [README.md](../README.md). Where the code is: [code-map.md](code-map.md). The look: [../DESIGN.md](../DESIGN.md).

## How it works

The owner sends an article in the chat. The assistant saves its text as one file in `content/articles/` and runs a small tool, which makes the finished pages. There is no admin page, no editor and no database (owner's decision, 2026-12-25).

| Place on the site | What shows | Made in |
|-------------------|------------|---------|
| First screen, on the left under the logo | The three newest: date and title, "See all" | `index.html`, between the `articles:latest` comments |
| Section between Objectives and Get Involved | The three newest with summary and picture, "All articles" | `index.html`, `articles:section` |
| Menu | "Articles" (goes to the section; on the article pages, to the list) | `index.html`, `articles:menu` |
| `/articles/` | Every article with summary and picture, newest first | `articles/index.html` |
| `/articles/<name>/` | One article: title, date, author if given, picture with caption, text | `articles/<name>/index.html` |

With no published article, none of these show: no panel, no section, no menu link, no pages.

## Publishing an article, step by step

1. Save the text as `content/articles/<name>.md`. The file name becomes the web address: short, only small letters, numbers and single hyphens. **Do not change it after publishing** (links to the article would break).
2. Keep the owner's words exactly ([../WORKING_RULES.md](../WORKING_RULES.md) section 5). If the summary is missing, propose one and ask.
3. `node tools/build-articles.js`, then look at the home page, the list and the article in the local preview (desktop, tablet, phone).
4. Show the owner. Release only on "commit and push it" ([deployment.md](deployment.md)). Commit the text **and** the made pages together.

The top of the file, then the text:

```
---
title: The title of the article
date: 2026-12-25
author: A name (leave the line out if none)
summary: One or two sentences for the lists and for search engines.
image: ai-in-schools.jpg
image-alt: What the picture shows, for people who cannot see it
caption: Who made the picture, or [where it comes from](https://example.org)
draft: yes (leave the line out to publish)
---
First paragraph. **Strong**, *italics*, [a link](https://example.org).

## A heading

- a list          1. a numbered list          > a quote
```

An empty line separates paragraphs. `###` makes a smaller heading. A plain web address becomes a link by itself. Anything else, HTML included, is shown as plain text. Tables and pictures between the paragraphs are not supported yet: extend `renderText()` and its tests when an article needs them.

## Pictures

One picture per article, optional. Put the file in `content/articles/` and name it in the `image` line; the tool copies it beside the article page, so the picture of a draft is never published.

- `.jpg` or `.png`, about 1600 pixels wide, wider than tall (16:9 looks best), at most 600 KB. The article shows it whole; the lists cut it to one shape (3:2, on phones 16:9), so keep the important part in the middle.
- `image-alt` is required with a picture; `caption` is optional and may hold a link.
- **Use only pictures we may publish** (our own, or with a licence or permission) and say in the caption whose they are.
- A photo with hidden camera data (place, time) is refused: save a clean copy first. This is checked for JPG only.
- A changed picture needs a **new file name**: browsers keep pictures for a year.
- The first screen shows no pictures, so nothing covers the instrument and the three titles fit.

## Correcting or removing

- **Correct:** edit the text file, run the tool, release. Pages are never kept by the browser, so visitors see it at once.
- **Remove:** delete the text file, run the tool (it removes the page), release. The old text stays in the git history.

## Drafts

`draft: yes` keeps an article off the pages. `node tools/build-articles.js --drafts` shows drafts in the **local preview only**; `tests/articles.test.js` then fails until the tool is run again without `--drafts`, so a draft cannot be released by accident. The text of a draft is still in git once committed.

## Rules

- **Never edit the pages in `articles/`** or the parts between the `articles:` comments by hand: the tool writes them again.
- **After any change to `index.html`** (header, footer, a new `?v=`) run the tool: the article pages copy these parts. The test fails if this is forgotten.
- The tool stops without changing anything when an article has a mistake (missing title, impossible date, bad link), or when `articles/` holds a page it did not make.
- The texts (`content/`) and the tool (`tools/`) are not published; only the made pages are.

## Not decided

- **Source and authors** (owner, 2026-12-25: "will be handled later"): articles will be published from a source, with its web addresses and its authors. Today there is one `author` line for one text; how several authors and source links are entered and shown is still to be designed with the owner.
- Links shared now use the review address and will change when the site gets its domain ([deployment.md](deployment.md)).
