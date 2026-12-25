'use strict';
/*
 * The articles, checked without a browser:
 *   - text becomes safe HTML (an article can never bring its own code), and a mistake in an article is reported, not published;
 *   - newest first, three on the home page, no trace of articles when there is none;
 *   - every made page follows the page rules (nothing inline, one h1, addresses that work from any folder);
 *   - the pages on disk are exactly what the tool makes now WITHOUT drafts: a draft, an old page, a page edited by hand or
 *     an index.html changed without running the tool again fails here, so it cannot be released;
 *   - the Worker keeps styles, scripts and images for a year but never a page, a redirect or a "not found".
 */
const fs = require('fs');
const path = require('path');
const h = require('./lite-harness');
const tool = require('../tools/build-articles.js');

const t = h.checker('articles');
const read = function (rel) { return tool.lf(fs.readFileSync(path.join(h.ROOT, rel), 'utf8')); };
const throws = function (fn, re) { try { fn(); return false; } catch (e) { return re.test(e.message); } };
const fail = function (why) { throw new Error(why); };
const inline = function (s) { return tool.renderInline(s, fail); };
const source = function (over, body) {
  const f = Object.assign({ title: 'A title', date: '2026-12-25', summary: 'A summary.' }, over);
  return '---\n' + Object.keys(f).filter(function (k) { return f[k] !== null; }).map(function (k) { return k + ': ' + f[k]; }).join('\n') + '\n---\n' + (body === undefined ? 'Text.' : body) + '\n';
};
const make = function (name, over, body) { return tool.parseArticle(name, source(over, body)); };

// 1. text to safe HTML
t.check('bold and italic', inline('a **b** and *c*') === 'a <strong>b</strong> and <em>c</em>', inline('a **b** and *c*'));
t.check('a named link', inline('[site](https://example.org/a_(b))') === '<a href="https://example.org/a_(b)" rel="noopener">site</a>', inline('[site](https://example.org/a_(b))'));
t.check('a bare address becomes a link, without the full stop after it', inline('See https://example.org/x.') === 'See <a href="https://example.org/x" rel="noopener">https://example.org/x</a>.', inline('See https://example.org/x.'));
t.check('HTML in an article is shown as text, never run', inline('<script>x</script> <img src=x onerror=y> "q" &') === '&lt;script&gt;x&lt;/script&gt; &lt;img src=x onerror=y&gt; &quot;q&quot; &amp;', inline('<script>x</script> <img src=x onerror=y> "q" &'));
['javascript:alert(1)', 'data:text/html,x', '//example.org', 'example.org'].forEach(function (address) {
  t.check('the link address ' + address + ' is refused', throws(function () { inline('[x](' + address + ')'); }, /must start with/));
});
t.check('headings, lists and quotes', tool.renderText('# One\n\n### Two\n\n- a\n- b\n  goes on\n\n1. c\n2. d\n\n> e\n\nf\ng', fail) ===
  '<h2>One</h2>\n<h3>Two</h3>\n<ul>\n  <li>a</li>\n  <li>b goes on</li>\n</ul>\n<ol>\n  <li>c</li>\n  <li>d</li>\n</ol>\n<blockquote><p>e</p></blockquote>\n<p>f g</p>');

// 2. mistakes are reported
['title', 'date', 'summary'].forEach(function (key) {
  t.check('an article without ' + key + ' is refused', throws(function () { const o = {}; o[key] = null; make('a', o); }, new RegExp('"' + key + ':" is missing')));
});
t.check('an article without text is refused', throws(function () { make('a', {}, ''); }, /there is no text/));
['2026-02-30', '25/12/2026', '2026-1-5'].forEach(function (date) { t.check('the date ' + date + ' is refused', throws(function () { make('a', { date: date }); }, /date must be a real one/)); });
['Big-Name', 'two words', 'a--b', '../x', 'index.html'].forEach(function (name) { t.check('the file name "' + name + '" is refused', throws(function () { make(name); }, /file name becomes the web address/)); });
t.check('an unknown line at the top is refused', throws(function () { make('a', { colour: 'red' }); }, /unknown line/));
t.check('"draft: maybe" is refused', throws(function () { make('a', { draft: 'maybe' }); }, /must be yes or no/));
['Photo.jpg', 'my photo.jpg', 'photo.gif', 'photo.svg', '../photo.jpg'].forEach(function (image) { t.check('the picture name "' + image + '" is refused', throws(function () { make('a', { image: image, 'image-alt': 'x' }); }, /picture must be a/)); });
t.check('a picture without a description is refused', throws(function () { make('a', { image: 'a.jpg' }); }, /image-alt:" is missing/));
t.check('a caption without a picture is refused', throws(function () { make('a', { caption: 'x' }); }, /without "image:"/));
const jpg = function (extra) { return Buffer.concat([Buffer.from([0xFF, 0xD8]), extra || Buffer.alloc(0), Buffer.from([0xFF, 0xC0, 0, 17, 8, 0x03, 0x84, 0x06, 0x40, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1, 0xFF, 0xD9])]); };
t.check('the size of a JPG is read from the file', JSON.stringify(tool.readPicture(jpg(), fail)) === '{"width":1600,"height":900}');
t.check('the size of a PNG is read from the file', tool.readPicture(fs.readFileSync(path.join(h.ROOT, 'assets', 'logo-mark.png')), fail).width === 1280);
t.check('a photo with hidden camera data is refused', throws(function () { tool.readPicture(jpg(Buffer.from([0xFF, 0xE1, 0, 8, 0x45, 0x78, 0x69, 0x66, 0, 0])), fail); }, /hidden camera data/));
t.check('a picture that is too big is refused', throws(function () { tool.readPicture(Buffer.alloc(601 * 1024), fail); }, /at most 600 KB/));
t.check('a file that is not a picture is refused', throws(function () { tool.readPicture(Buffer.from('<svg onload=x></svg>, not a picture'), fail); }, /not a readable/));
t.check('the date is written in words', make('a', { date: '2026-12-05' }).dateText === '5 December 2026', make('a', { date: '2026-12-05' }).dateText);

// 3. the home page
const home = read('index.html');
const five = tool.sortArticles([make('old', { date: '2026-01-01' }), make('newest', { date: '2026-12-25', image: 'photo.jpg', 'image-alt': 'A "b"', caption: 'By [x](https://example.org) <i>' }), make('b', { date: '2026-06-01' }), make('a', { date: '2026-06-01', title: 'A <b> & "q"' }), make('older', { date: '2025-01-01' })]);
t.check('newest first, the same day by name', five.map(function (a) { return a.name; }).join() === 'newest,a,b,old,older', five.map(function (a) { return a.name; }));
five[0].picture = { width: 1600, height: 900 };
const made = tool.buildAll(home, five);
const filled = made['index.html'];
const panel = (filled.match(/<aside class="latest"[\s\S]*?<\/aside>/) || [''])[0];
const names = function (html) { return (html.match(/href="\/articles\/[a-z0-9-]+\//g) || []).map(function (s) { return s.split('/')[2]; }).join(); };
t.check('the first screen shows the three newest articles', names(panel) === 'newest,a,b', names(panel));
t.check('the newest articles come right after the logo, before Our Aim', filled.indexOf('</h1>') < filled.indexOf(panel) && filled.indexOf(panel) < filled.indexOf('id="about"') && panel !== '');
const order = ['id="objectives"', 'id="articles"', 'id="get-involved"'].map(function (s) { return filled.indexOf(s); });
t.check('the section is between the Objectives and Get Involved', order[0] > 0 && order[0] < order[1] && order[1] < order[2], order);
const shown = function (html) { return html.match(/<img src="\/articles\/newest\/photo\.jpg" width="1600" height="900" alt="[^"]*"[^>]*>/g) || []; };
t.check('the article shows its picture with the description and the caption', shown(made['articles/newest/index.html']).length === 1 && made['articles/newest/index.html'].indexOf('alt="A &quot;b&quot;">\n          <figcaption>By <a href="https://example.org" rel="noopener">x</a> &lt;i&gt;</figcaption>') !== -1);
t.check('the picture is in the home page section and in the list, not in the first screen', shown(filled).length === 1 && shown(made['articles/index.html']).length === 1 && panel.indexOf('<img') === -1);
t.check('an article without a picture has none', made['articles/a/index.html'].indexOf('<figure') === -1);
t.check('the picture is copied beside its article', JSON.stringify(tool.picturesOf(five)) === '{"articles/newest/photo.jpg":"content/articles/photo.jpg"}');
t.check('the menu has the Articles link', filled.indexOf('<li><a href="#articles">Articles</a></li>') !== -1);
t.check('building twice changes nothing', tool.fillHome(filled, five) === filled);
const empty = tool.buildAll(filled, []);
t.check('without articles there is no page, no panel, no section and no menu link', Object.keys(empty).join() === 'index.html' && !/class="latest"|id="articles"|#articles/.test(empty['index.html']), Object.keys(empty));

// 4. the made pages follow the page rules
Object.keys(made).filter(function (rel) { return rel !== 'index.html'; }).forEach(function (rel) {
  const html = made[rel];
  t.check(rel + ': nothing inline', !/\sstyle\s*=|<style[\s>]|<[^>]*\son[a-z]+\s*=/i.test(html) && (html.match(/<script\b[^>]*>/g) || []).every(function (s) { return / src=/.test(s); }));
  t.check(rel + ': exactly one h1', (html.match(/<h1[\s>]/g) || []).length === 1);
  t.check(rel + ': the small logo shows in the header', html.indexOf('class="site-header show-brand"') !== -1);
  const addresses = (html.match(/(?:href|src)="[^"]*"/g) || []).map(function (s) { return s.replace(/^\w+="|"$/g, ''); });
  t.check(rel + ': every address works from any folder', addresses.length > 10 && addresses.every(function (a) { return /^(\/|https:\/\/)/.test(a) || a === '#main'; }), addresses.filter(function (a) { return !/^(\/|https:|#main)/.test(a); }));
  t.check(rel + ': it loads only our own files and the two font hosts', (html.match(/<(?:link|img|script)\b[^>]*>/g) || []).every(function (s) { return /(?:href|src)="(\/(?!\/)|https:\/\/fonts\.(googleapis|gstatic)\.com)/.test(s); }));
  addresses.filter(function (a) { return /^\/(css|js|assets|favicon)/.test(a); }).forEach(function (a) { t.check(rel + ': ' + a + ' exists', fs.existsSync(path.join(h.ROOT, a.split('?')[0]))); });
  addresses.filter(function (a) { return /^\/#/.test(a); }).forEach(function (a) { t.check(rel + ': ' + a + ' is a section of the home page', filled.indexOf('id="' + a.slice(2) + '"') !== -1); });
});
t.check('a title with special characters is escaped', made['articles/a/index.html'].indexOf('<h1>A &lt;b&gt; &amp; &quot;q&quot;</h1>') !== -1 && made['articles/a/index.html'].indexOf('<title>A &lt;b&gt; &amp;') !== -1);

// 5. what is on disk now is ready for a release
const published = tool.loadArticles(false);
const now = tool.buildAll(home, published);
const pictures = tool.picturesOf(published);
const again = 'run "node tools/build-articles.js" (without --drafts) before a release';
t.check('index.html is up to date and shows no draft: ' + again, now['index.html'] === home);
(function walk(rel) {
  if (!fs.existsSync(path.join(h.ROOT, rel))) return;
  fs.readdirSync(path.join(h.ROOT, rel), { withFileTypes: true }).forEach(function (e) {
    const file = rel + '/' + e.name;
    if (e.isDirectory()) walk(file); else t.check(file + ' belongs to a published article: ' + again, !!(now[file] || pictures[file]));
  });
})('articles');
Object.keys(pictures).forEach(function (rel) {
  const file = path.join(h.ROOT, rel);
  t.check(rel + ' is copied and up to date: ' + again, fs.existsSync(file) && fs.readFileSync(file).equals(fs.readFileSync(path.join(h.ROOT, pictures[rel]))));
});
Object.keys(now).filter(function (rel) { return rel !== 'index.html'; }).forEach(function (rel) {
  t.check(rel + ' is made and up to date: ' + again, fs.existsSync(path.join(h.ROOT, rel)) && read(rel) === now[rel]);
});

// 6. the Worker's cache rule, on the real Worker code with a pretend file store
(async function () {
  const worker = (await import('data:text/javascript,' + encodeURIComponent(read('src/worker.js')))).default;
  const cache = async function (address, status) {
    const r = await worker.fetch(new Request('https://example.org' + address), { ASSETS: { fetch: async function () { return new Response(status === 304 ? null : 'x', { status: status }); } } });
    return r.headers.get('Cache-Control');
  };
  for (const a of ['/css/styles.css?v=1', '/js/main.js', '/assets/logo-mark.png', '/favicon.ico', '/articles/a/photo.jpg']) t.check('kept for a year: ' + a, /max-age=31536000/.test(await cache(a, 200)), await cache(a, 200));
  for (const c of [['/', 200], ['/articles/', 200], ['/articles/a/', 200], ['/index.html', 200], ['/articles/a', 307], ['/assets/missing.png', 404], ['/articles/missing/', 404]]) t.check('never kept: ' + c.join(' '), /no-store/.test(await cache(c[0], c[1])), await cache(c[0], c[1]));
  process.exit(t.done() ? 0 : 1);
})().catch(function (e) { console.log('  FAIL [articles] ' + e.message); process.exit(1); });
