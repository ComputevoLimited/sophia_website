'use strict';
/*
 * Turns the article texts in content/articles/*.md into finished pages.   node tools/build-articles.js [--drafts]
 *   content/articles/<name>.md  ->  articles/<name>/index.html   (one page for each article, its picture copied beside it)
 *                                   articles/index.html          (the list of all articles)
 *                                   index.html                   (the parts between the "articles:" comments)
 * An article with "link:" was published somewhere else: it gets no page here, only its title, source, summary and a button
 * that opens the original.
 * The header, footer, fonts and versions of the article pages are copied from index.html, so they are written only once:
 * run this again after ANY change to index.html. With no published article, no page is made and the parts stay empty.
 * Articles marked "draft: yes" are left out. --drafts puts them in, for the local preview only: tests/articles.test.js
 * then fails until the tool is run again without it, so a draft cannot be released.
 * Never edit the pages in articles/ by hand. How to write an article: docs/manual/articles.md.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const MARK = '<!-- Made by tools/build-articles.js: do not edit by hand -->';
const LATEST = 3;   // how many articles the home page shows
// Shown beside the lists as soon as one article in them comes from somewhere else (owner, 2027-01-02)
const NOTE = 'Unless SOPHIA is named as the source, these articles were written and published by others. Their copyright belongs to their authors and publishers.';
const PICTURE_LIMIT = 600 * 1024;   // bytes: a bigger picture makes the page slow on phones
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const lf = function (s) { return s.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n'); };
const escapeHtml = function (s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };

// ---------------------------------------------------------------- reading an article

function parseArticle(name, source) {
  const fail = function (why) { throw new Error('content/articles/' + name + '.md: ' + why); };
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) fail('the file name becomes the web address: use only small letters, numbers and single hyphens');
  const m = lf(source).match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) fail('it must start with a block between two --- lines (title, date, summary)');
  const article = { name: name, body: m[2].trim() };
  m[1].split('\n').forEach(function (line) {
    if (!line.trim()) return;
    const field = line.match(/^(title|date|author|summary|draft|image|image-alt|caption|link|source):\s*(.*?)\s*$/);
    if (!field) fail('unknown line at the top: "' + line + '"');
    article[field[1]] = field[2];
  });
  ['title', 'date', 'summary'].forEach(function (key) { if (!article[key]) fail('"' + key + ':" is missing'); });
  if (article.link) checkLink(article, fail);
  else if (article.source) fail('"source:" without "link:"');
  else if (!article.body) fail('there is no text');
  const day = new Date(article.date + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(article.date) || isNaN(day) || day.toISOString().slice(0, 10) !== article.date) fail('the date must be a real one, written like 2026-12-25');
  if (article.draft && !/^(yes|no)$/.test(article.draft)) fail('"draft:" must be yes or no');
  article.draft = article.draft === 'yes';
  if (article.image && !/^[a-z0-9]+(-[a-z0-9]+)*\.(jpg|jpeg|png)$/.test(article.image)) fail('the picture must be a .jpg or .png file with a name of small letters, numbers and single hyphens');
  if (article.image && !article['image-alt']) fail('"image-alt:" is missing: say in a few words what the picture shows, for people who cannot see it');
  if (!article.image && (article['image-alt'] || article.caption)) fail('"image-alt:" or "caption:" without "image:"');
  if (article.caption) article.captionHtml = renderInline(article.caption, fail);
  article.dateText = day.getUTCDate() + ' ' + MONTHS[day.getUTCMonth()] + ' ' + day.getUTCFullYear();
  article.html = renderText(article.body, fail);
  return article;
}

// An article published somewhere else: the button opens the original, so nothing of it is copied here
function checkLink(article, fail) {
  let address;
  try { address = new URL(article.link); } catch (e) { fail('the link "' + article.link + '" is not a web address'); }
  if (address.protocol !== 'https:' || address.username || /[\s"<>]/.test(article.link)) fail('the link "' + article.link + '" must be a plain address that starts with https://');
  if (!article.source) fail('"source:" is missing: the name of the newspaper, magazine or site that published it');
  if (article.body) fail('an article with "link:" cannot have a text of its own: the button opens the original');
  if (article.image) fail('an article with "link:" cannot have a picture: the pictures belong to those who published it');
}

// The size in pixels, read from the file itself, so the page keeps the right space while the picture loads
function readPicture(bytes, fail) {
  if (bytes.length > PICTURE_LIMIT) fail('the picture is ' + Math.round(bytes.length / 1024) + ' KB; make a copy of at most ' + PICTURE_LIMIT / 1024 + ' KB (1600 pixels wide is enough)');
  if (bytes.length > 24 && bytes.toString('latin1', 1, 4) === 'PNG') return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  if (bytes.length > 4 && bytes.readUInt16BE(0) === 0xFFD8) {
    for (let at = 2; at + 9 < bytes.length && bytes[at] === 0xFF; at += 2 + bytes.readUInt16BE(at + 2)) {
      const kind = bytes[at + 1];
      if (kind === 0xE1 && bytes.toString('latin1', at + 4, at + 8) === 'Exif') fail('the picture carries hidden camera data (it can hold the place and the time); save a clean copy without it');
      if (kind >= 0xC0 && kind <= 0xCF && kind !== 0xC4 && kind !== 0xC8 && kind !== 0xCC) return { width: bytes.readUInt16BE(at + 7), height: bytes.readUInt16BE(at + 5) };
    }
  }
  return fail('the picture is not a readable JPG or PNG file');
}

// Newest first; the same day goes by name so the order never changes by itself
function sortArticles(list) {
  return list.slice().sort(function (a, b) { return a.date === b.date ? (a.name < b.name ? -1 : 1) : (a.date < b.date ? 1 : -1); });
}

function loadArticles(drafts) {
  const dir = path.join(ROOT, 'content', 'articles');
  if (!fs.existsSync(dir)) return [];
  const all = fs.readdirSync(dir).filter(function (f) { return /\.md$/.test(f); }).map(function (f) {
    const article = parseArticle(f.replace(/\.md$/, ''), fs.readFileSync(path.join(dir, f), 'utf8'));
    const fail = function (why) { throw new Error('content/articles/' + f + ': ' + why); };
    if (article.image) {
      if (!fs.existsSync(path.join(dir, article.image))) fail('the picture content/articles/' + article.image + ' does not exist');
      article.picture = readPicture(fs.readFileSync(path.join(dir, article.image)), fail);
    }
    return article;
  });
  return sortArticles(all.filter(function (a) { return drafts || !a.draft; }));
}

// ---------------------------------------------------------------- text to HTML (a small, safe part of Markdown)

// Bold, italic and links inside a line. Everything else is escaped, so an article can never bring its own HTML.
function renderInline(text, fail) {
  const links = [];
  const keep = function (address, label) {
    if (!/^(https?:\/\/|mailto:|\/(?!\/))/.test(address)) fail('the link "' + address + '" must start with https://, mailto: or /');
    links.push('<a href="' + escapeHtml(address) + '"' + (/^http/.test(address) ? ' rel="noopener"' : '') + '>' + label + '</a>');
    return '\u0000' + (links.length - 1) + '\u0000';
  };
  const emphasis = function (s) { return s.replace(/\*\*(?=\S)(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(?=\S)(.+?)\*/g, '<em>$1</em>'); };
  let s = text.replace(/\u0000/g, '');
  s = s.replace(/\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/g, function (all, label, address) { return keep(address, emphasis(escapeHtml(label))); });
  s = s.replace(/https?:\/\/[^\s<>"\u0000]*[^\s<>"\u0000.,;:!?)]/g, function (address) { return keep(address, escapeHtml(address)); });
  return emphasis(escapeHtml(s)).replace(/\u0000(\d+)\u0000/g, function (all, i) { return links[i]; });
}

// Blocks: "## " and "### " headings, "- " and "1. " lists, "> " quotes; everything else is a paragraph
function renderText(body, fail) {
  const out = [];
  let block = null;   // { kind, lines, start }
  const flush = function () {
    if (!block) return;
    const inline = function (s) { return renderInline(s, fail); };
    if (block.kind === 'p') out.push('<p>' + inline(block.lines.join(' ')) + '</p>');
    else if (block.kind === 'quote') out.push('<blockquote><p>' + inline(block.lines.join(' ')) + '</p></blockquote>');
    else {
      const start = block.kind === 'ol' && block.start !== 1 ? ' start="' + block.start + '"' : '';
      out.push('<' + block.kind + start + '>\n' + block.lines.map(function (l) { return '  <li>' + inline(l) + '</li>'; }).join('\n') + '\n</' + block.kind + '>');
    }
    block = null;
  };
  const add = function (kind, line, start) {
    if (!block || block.kind !== kind) { flush(); block = { kind: kind, lines: [], start: start }; }
    block.lines.push(line);
  };
  lf(body).split('\n').forEach(function (raw) {
    const line = raw.trim();
    let m;
    if (!line) flush();
    else if ((m = line.match(/^(#{1,3})\s+(.*)$/))) {
      flush();
      const level = m[1].length === 3 ? 'h3' : 'h2';   // the title of the article is the only h1
      out.push('<' + level + '>' + renderInline(m[2], fail) + '</' + level + '>');
    }
    else if ((m = line.match(/^[-*]\s+(.*)$/))) add('ul', m[1]);
    else if ((m = line.match(/^(\d{1,3})\.\s+(.*)$/))) add('ol', m[2], Number(m[1]));
    else if ((m = line.match(/^>\s?(.*)$/))) add('quote', m[1]);
    else if (block && (block.kind === 'ul' || block.kind === 'ol')) block.lines[block.lines.length - 1] += ' ' + line;   // a list line that wraps
    else add('p', line);
  });
  flush();
  return out.join('\n');
}

// ---------------------------------------------------------------- pages

const indent = function (html, spaces) { return html.split('\n').map(function (l) { return l ? ' '.repeat(spaces) + l : l; }).join('\n'); };
const link = function (a) { return '<a href="' + (a.link ? '#article-' + a.name : '/articles/' + a.name + '/') + '">' + escapeHtml(a.title) + '</a>'; };
const time = function (a) { return '<time datetime="' + a.date + '">' + a.dateText + '</time>'; };

const image = function (a, alt, more) { return '<img src="/articles/' + a.name + '/' + a.image + '" width="' + a.picture.width + '" height="' + a.picture.height + '" alt="' + escapeHtml(alt) + '"' + more + '>'; };

const note = function (list) { return list.some(function (a) { return a.link; }) ? '<p class="article-note">' + NOTE + '</p>' : ''; };

// The button of an article published somewhere else. Its hidden label says which article, and that a new tab opens
const readButton = function (a) {
  return '<a class="btn btn-primary read-full" href="' + escapeHtml(a.link) + '" target="_blank" rel="noopener" aria-label="Read Full Article... ' + escapeHtml(a.title) + ' (' + escapeHtml(a.source) + ', opens in a new tab)">Read Full Article...</a>';
};

// Rows with date, title, summary and picture: the home page section and the list page. "tag" is the heading level that fits
// the page. The picture has an empty alt here: the title beside it already says what the link is.
function renderRows(list, tag, rowClass) {
  return '<ul class="article-rows">\n' + list.map(function (a) {
    const classes = [rowClass, a.picture ? 'with-picture' : ''].filter(Boolean).join(' ');
    if (a.link) {
      return '  <li' + (classes ? ' class="' + classes + '"' : '') + ' id="article-' + a.name + '">\n    <div class="row-source">' + time(a) + '<span>' + escapeHtml(a.source) + '</span>' + (a.author ? '<span>' + escapeHtml(a.author) + '</span>' : '') + '</div>\n' +
        '    <' + tag + '>' + escapeHtml(a.title) + '</' + tag + '>\n    <p>' + escapeHtml(a.summary) + '</p>\n    ' + readButton(a) + '\n  </li>';
    }
    return '  <li' + (classes ? ' class="' + classes + '"' : '') + '>\n    <div>\n      <div class="row-source">' + time(a) + '<span>SOPHIA</span></div>\n      <' + tag + '>' + link(a) + '</' + tag + '>\n      <p>' + escapeHtml(a.summary) + '</p>\n    </div>\n' +
      (a.picture ? '    ' + image(a, '', ' loading="lazy"') + '\n' : '') + '  </li>';
  }).join('\n') + '\n</ul>';
}

// The three parts of index.html that belong to the articles
function homeParts(list) {
  if (!list.length) return { menu: '', latest: '', section: '' };
  const newest = list.slice(0, LATEST);
  return {
    menu: '<li><a href="#articles">Articles</a></li>',
    latest: '<aside class="latest" aria-labelledby="latest-title">\n  <div class="latest-head">\n    <h2 class="eyebrow" id="latest-title">Latest articles</h2>\n    <a href="/articles/" aria-label="See all articles">See all</a>\n  </div>\n  <ul>\n' +
      newest.map(function (a) { return '    <li>' + time(a) + link(a) + '</li>'; }).join('\n') + '\n  </ul>\n</aside>',
    section: '<section class="section articles" id="articles">\n  <div class="container split">\n    <div class="split-head sticky reveal">\n      <h2 class="section-title">Latest articles</h2>\n      <a class="more" href="/articles/">All articles</a>\n' + (note(list) ? '      ' + note(list) + '\n' : '') + '    </div>\n' +
      indent(renderRows(newest, 'h3', 'reveal'), 4) + '\n  </div>\n</section>',
  };
}

function fillHome(home, list) {
  const parts = homeParts(list);
  return Object.keys(parts).reduce(function (html, key) {
    const re = new RegExp('^([ ]*)<!-- articles:' + key + ' -->\\n(?:[\\s\\S]*?\\n)??[ ]*<!-- /articles:' + key + ' -->', 'm');
    if (!re.test(html)) throw new Error('index.html: the comments <!-- articles:' + key + ' --> and <!-- /articles:' + key + ' --> are missing');
    return html.replace(re, function (all, space) {
      return space + '<!-- articles:' + key + ' -->\n' + (parts[key] ? indent(parts[key], space.length) + '\n' : '') + space + '<!-- /articles:' + key + ' -->';
    });
  }, lf(home));
}

// A page of its own: head, header and footer come from the home page, with addresses that work from any folder
function renderPage(home, title, description, main) {
  const take = function (re, what) { const m = home.match(re); if (!m) throw new Error('index.html: could not find ' + what); return m[0]; };
  const fromRoot = function (html) {
    return html.replace(/href="#articles"/g, 'href="/articles/"').replace(/href="#/g, 'href="/#').replace(/(href|src)="(?!https?:|\/|mailto:)/g, '$1="/');
  };
  const head = fromRoot(take(/<head>[\s\S]*?<\/head>/, 'the head'))
    .replace(/<title>[\s\S]*?<\/title>/, function () { return '<title>' + escapeHtml(title) + ' — SOPHIA</title>'; })
    .replace(/(<meta name="description" content=")[^"]*/, function (all, start) { return start + escapeHtml(description); });
  const header = fromRoot(take(/<header[\s\S]*?<\/header>/, 'the header'))
    .replace('class="site-header"', 'class="site-header show-brand"')   // no big logo on these pages, so the small one always shows
    .replace(/\n[ ]*<!-- \/?articles:menu -->/g, '');
  const footer = fromRoot(take(/<footer[\s\S]*?<\/footer>/, 'the footer'));
  const script = fromRoot(take(/<script src="js\/main\.js[^>]*><\/script>/, 'the script'));
  return '<!doctype html>\n<html lang="en">\n' + head + '\n<body>\n\n  ' + MARK + '\n  <a class="skip-link" href="#main">Skip to content</a>\n\n  ' +
    header + '\n\n  <main id="main">\n' + indent(main, 4) + '\n  </main>\n\n  ' + footer + '\n\n  ' + script + '\n</body>\n</html>\n';
}

function renderArticle(home, a) {
  const figure = !a.picture ? '' : '    <figure class="article-picture">\n      ' + image(a, a['image-alt'], '') + '\n' + (a.captionHtml ? '      <figcaption>' + a.captionHtml + '</figcaption>\n' : '') + '    </figure>\n';
  return renderPage(home, a.title, a.summary,
    '<article class="section article">\n  <div class="container">\n    <a class="more back" href="/articles/">All articles</a>\n    <h1>' + escapeHtml(a.title) + '</h1>\n    <p class="article-meta">' + time(a) + '<span>SOPHIA</span>' +
    (a.author ? '<span class="article-author">' + escapeHtml(a.author) + '</span>' : '') + '</p>\n' + figure + '    <div class="article-body">\n' + indent(a.html, 6) + '\n    </div>\n    <a class="more back" href="/articles/">All articles</a>\n  </div>\n</article>');
}

function renderList(home, list) {
  return renderPage(home, 'Articles', 'Articles on the impacts of Artificial Intelligence on society and individuals, chosen by SOPHIA.',
    '<section class="section article-index">\n  <div class="container">\n    <h1>Articles</h1>\n' + (note(list) ? '    ' + note(list) + '\n' : '') + indent(renderRows(list, 'h2'), 4) + '\n  </div>\n</section>');
}

// Every file the tool makes: { 'index.html': text, 'articles/index.html': text, ... }
function buildAll(home, list) {
  const files = { 'index.html': fillHome(home, list) };
  if (list.length) files['articles/index.html'] = renderList(files['index.html'], list);
  list.forEach(function (a) { if (!a.link) files['articles/' + a.name + '/index.html'] = renderArticle(files['index.html'], a); });
  return files;
}

// Pages on disk (only index.html files in articles/ and one folder below)
function madePages() {
  const dir = path.join(ROOT, 'articles');
  if (!fs.existsSync(dir)) return [];
  const found = fs.existsSync(path.join(dir, 'index.html')) ? ['articles/index.html'] : [];
  fs.readdirSync(dir, { withFileTypes: true }).forEach(function (e) {
    if (e.isDirectory() && fs.existsSync(path.join(dir, e.name, 'index.html'))) found.push('articles/' + e.name + '/index.html');
  });
  return found;
}

// Which picture goes where: { 'articles/<name>/<picture>': 'content/articles/<picture>' }
function picturesOf(list) {
  const out = {};
  list.forEach(function (a) { if (a.picture) out['articles/' + a.name + '/' + a.image] = 'content/articles/' + a.image; });
  return out;
}

// Pictures on disk that a made page shows from its own folder
function madePictures() {
  const out = [];
  madePages().forEach(function (rel) {
    const folder = path.posix.dirname(rel);
    const re = new RegExp('src="/(' + folder + '/[a-z0-9-]+\\.(?:jpg|jpeg|png))"', 'g');
    const html = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    let m;
    while ((m = re.exec(html))) if (out.indexOf(m[1]) === -1 && fs.existsSync(path.join(ROOT, m[1]))) out.push(m[1]);
  });
  return out;
}

function main() {
  const drafts = process.argv.indexOf('--drafts') !== -1;
  const homePath = path.join(ROOT, 'index.html');
  const home = fs.readFileSync(homePath, 'utf8');
  const eol = home.indexOf('\r\n') !== -1 ? '\r\n' : '\n';
  const list = loadArticles(drafts);
  const files = buildAll(home, list);   // everything is made first, so a mistake in one article changes nothing on disk
  madePages().forEach(function (rel) {   // never delete or overwrite a page that came from somewhere else
    if (fs.readFileSync(path.join(ROOT, rel), 'utf8').indexOf(MARK) === -1) throw new Error(rel + ' was not made by this tool. Look at it and move it away first; nothing was changed');
  });
  const pictures = picturesOf(list);
  madePictures().concat(madePages()).forEach(function (rel) {   // the pictures first: the page is what names them
    if (files[rel] || pictures[rel]) return;
    fs.unlinkSync(path.join(ROOT, rel));
    const dir = path.dirname(path.join(ROOT, rel));
    if (!fs.readdirSync(dir).length) fs.rmdirSync(dir);
    console.log('removed  ' + rel);
  });
  const top = path.join(ROOT, 'articles');
  if (!list.length && fs.existsSync(top) && !fs.readdirSync(top).length) fs.rmdirSync(top);
  Object.keys(files).forEach(function (rel) {
    fs.mkdirSync(path.dirname(path.join(ROOT, rel)), { recursive: true });
    fs.writeFileSync(path.join(ROOT, rel), files[rel].replace(/\n/g, eol));
  });
  Object.keys(pictures).forEach(function (rel) { fs.copyFileSync(path.join(ROOT, pictures[rel]), path.join(ROOT, rel)); });
  list.forEach(function (a) { console.log((a.draft ? 'DRAFT    ' : 'article  ') + a.date + '  ' + (a.link || '/articles/' + a.name + '/')); });
  console.log(list.length + ' article(s)' + (list.some(function (a) { return a.draft; }) ? ' — drafts included: for the local preview only, run again without --drafts before a release' : ''));
}

module.exports = { ROOT, lf, parseArticle, sortArticles, loadArticles, renderInline, renderText, readPicture, fillHome, buildAll, picturesOf, madePages, madePictures };
if (require.main === module) {
  try { main(); } catch (e) { console.log('NOT BUILT: ' + e.message); process.exit(1); }
}
