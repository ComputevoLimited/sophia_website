# Articles — SOPHIA website

Back to [MANUAL.md](../MANUAL.md) and [README.md](../README.md). Where the code is: [code-map.md](code-map.md). The look: [../DESIGN.md](../DESIGN.md).

## How it works

The owner sends an article, or the address of one published somewhere else, in the chat. The assistant saves its text as one file in `content/articles/` and runs a small tool, which makes the finished pages. There is no admin page, no editor and no database (owner's decision, 2026-12-25).

| Place on the site | What shows | Made in |
|-------------------|------------|---------|
| First screen, on the left under the logo | The three newest: date and title, "See all" | `index.html`, between the `articles:latest` comments |
| Section between Objectives and Get Involved | The three newest with summary and picture, "All articles" | `index.html`, `articles:section` |
| Menu | "Articles" (goes to the section; on the article pages, to the list) | `index.html`, `articles:menu` |
| `/articles/` | Every article with summary and picture, newest first | `articles/index.html` |
| `/articles/<name>/` | One of **our own** articles: title, date, author if given, picture with caption, text | `articles/<name>/index.html` |

With no published article, none of these show: no panel, no section, no menu link, no pages.

## Two kinds of article

| | Our own text | Published somewhere else (since 2027-01-02) |
|---|---|---|
| The owner sends | The text | Only the web address |
| Shows in the section and the list | Date, **SOPHIA**, title, summary, small picture | Date, source, author, title, a very short summary, the button **Read Full Article...** |
| The button or title opens | Its page on our site | The original, in a new tab (a title on the first screen leads to the summary first) |
| Page on our site | Yes | No |

Both kinds stand in one list, newest first by the date of publication. Articles of the same day go by file name.

## Adding an article published somewhere else

1. Open the address in the browser and read it. Take the **title exactly as printed**, the date it was first published, the source and the authors from the page; never guess them. If the page shows no exact date, it is in the page's own data (`article:published_time`).
2. Write the summary in our own words: one or two short sentences, only what the article says. **Never copy its text or its pictures**: they belong to the publisher. The tool refuses both.
3. Look at the publisher's terms (table below; add a new publisher to it). If they do not allow a link to a single article, or the article needs a subscription, tell the owner before adding it.
4. Save `content/articles/<name>.md` with nothing below the second line of dashes, then continue with step 3 of the next section.

```
---
title: The title exactly as printed
date: 2027-01-01
link: https://www.example.org/the-article
source: The name of the newspaper, magazine or site
author: Ann Example and Bob Example (leave the line out if none)
summary: One or two short sentences in our own words.
---
```

Nothing tells us when an original moves or disappears: look at the links now and then.

**The note beside the lists** (owner, 2027-01-02) says that articles were written and published by others, who keep the copyright, unless SOPHIA is named as the source. It is `NOTE` in `tools/build-articles.js` and shows as soon as one article comes from somewhere else. That is why our own articles are marked SOPHIA.

**Copyright** (looked at 2027-01-02, not legal advice). We copy only the title; the summary is ours and the rest is a link. EU Directive 2019/790, Article 15, leaves links and very short extracts free; some headlines can be protected in the UK (NLA v Meltwater, 2011).

| Publisher | Its terms about links |
|---|---|
| TechRadar (Future) | Fair links allowed, without suggesting it supports us; anything more needs a licence |
| The Guardian | No rule about links found; its content only for personal, non-commercial use |
| Computer Weekly (TechTarget) | No rule about links found; no copying without permission |
| AI Magazine (BizClik) | Terms not found |
| The Telegraph | **Links only to its homepage: do not add its articles** (the owner removed one, 2027-01-02) |

## Publishing our own article, step by step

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
- The tool stops without changing anything when an article has a mistake (missing title, impossible date, bad link, a link without its source), or when `articles/` holds a page it did not make.
- The texts (`content/`) and the tool (`tools/`) are not published; only the made pages are.

## Not decided

- Links shared now use the review address and will change when the site gets its domain ([deployment.md](deployment.md)).
