'use strict';
/*
 * Read-only check of a DEPLOYED site (it only asks for pages; it never sends data, never fills the form).
 *   node tests/smoke.js https://sophia-website-stg.computevo-limited.workers.dev
 * Checks: the public pages answer; the private addresses are "not found" (the docs, tests, source, config); the security
 * headers are present; the served stylesheet, script and article pages are identical to the ones in this project; pages are
 * never kept by the browser, styles are.
 * Not part of `node tests/run.js` (it needs the network and a deploy). Run it after every deploy.
 */
const fs = require('fs');
const path = require('path');
const { madePages, madePictures } = require('../tools/build-articles.js');

const base = (process.argv[2] || '').replace(/\/+$/, '');
if (!/^https?:\/\//.test(base)) { console.log('Usage: node tests/smoke.js <site address>'); process.exit(2); }
const ROOT = path.resolve(__dirname, '..');
let fail = 0;
function check(what, ok, extra) { if (!ok) { fail++; console.log('  FAIL ' + what + (extra !== undefined ? '  -> ' + extra : '')); } else console.log('  ok   ' + what); }
async function get(p) { return fetch(base + p, { redirect: 'manual' }); }
const norm = function (s) { return s.replace(/\r\n/g, '\n'); };

(async function () {
  // public pages
  const home = await get('/');
  check('/ answers 200', home.status === 200, home.status);
  const homeText = await home.text();
  check('/ is the SOPHIA page', /<title>SOPHIA/.test(homeText));
  for (const p of ['/css/styles.css', '/js/main.js', '/favicon.ico', '/assets/logo-mark.png', '/assets/logo-mark-light-sm.png', '/assets/logo-eye-light.png', '/assets/favicon-32.png']) {
    const r = await get(p); check(p + ' answers 200', r.status === 200, r.status);
  }

  // private addresses must NOT be served
  for (const p of ['/docs/README.md', '/docs/WORKING_RULES.md', '/docs/manual/code-map.md', '/CLAUDE.md', '/tests/run.js', '/tests/smoke.js', '/src/worker.js', '/tools/build-articles.js', '/package.json', '/wrangler.jsonc', '/.assetsignore', '/.gitignore', '/.github/workflows/deploy-stg.yml']) {
    const r = await get(p); check(p + ' is not published (' + r.status + ')', r.status === 404, r.status);
  }

  const texts = path.join(ROOT, 'content', 'articles');   // the texts of the articles, drafts too
  for (const f of fs.existsSync(texts) ? fs.readdirSync(texts) : []) {
    const r = await get('/content/articles/' + f); check('/content/articles/' + f + ' is not published (' + r.status + ')', r.status === 404, r.status);
  }

  // article pages
  for (const rel of madePages()) {
    const p = '/' + rel.replace(/index\.html$/, '');
    const r = await get(p);
    check(p + ' answers 200 and is identical to the project file', r.status === 200 && norm(await r.text()) === norm(fs.readFileSync(path.join(ROOT, rel), 'utf8')), r.status);
    check(p + ' is never kept by the browser', /no-store/.test(r.headers.get('cache-control') || ''), r.headers.get('cache-control'));
  }

  for (const rel of madePictures()) {
    const r = await get('/' + rel);
    check('/' + rel + ' answers 200 and is identical to the project file', r.status === 200 && Buffer.from(await r.arrayBuffer()).equals(fs.readFileSync(path.join(ROOT, rel))), r.status);
  }

  // what browsers may keep
  check('/ is never kept by the browser', /no-store/.test(home.headers.get('cache-control') || ''), home.headers.get('cache-control'));
  const style = (await get('/css/styles.css')).headers.get('cache-control');
  check('/css/styles.css is kept for a year', /max-age=31536000/.test(style || ''), style);
  const missing = await get('/articles/no-such-article/');
  check('a missing article is "not found" and that answer is never kept', missing.status === 404 && /no-store/.test(missing.headers.get('cache-control') || ''), missing.status);

  // security headers on the page
  ['content-security-policy', 'x-frame-options', 'x-content-type-options', 'strict-transport-security', 'referrer-policy', 'permissions-policy'].forEach(function (name) {
    check('header ' + name + ' is present', !!home.headers.get(name));
  });
  check("the policy has no 'unsafe-inline'", (home.headers.get('content-security-policy') || '').indexOf('unsafe-inline') === -1);

  // the served files are the project's own
  for (const p of ['css/styles.css', 'js/main.js']) {
    const live = norm(await (await get('/' + p)).text());
    const local = norm(fs.readFileSync(path.join(ROOT, p), 'utf8'));
    check('/' + p + ' is identical to the project file', live === local);
  }
  check('/ names the same stylesheet and script versions as index.html', (function () {
    const v = function (s, re) { return (s.match(re) || [])[1]; };
    const local = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    return v(homeText, /styles\.css\?v=(\d+)/) === v(local, /styles\.css\?v=(\d+)/) && v(homeText, /main\.js\?v=(\d+)/) === v(local, /main\.js\?v=(\d+)/);
  })());

  console.log('\n' + (fail ? 'FAILED: ' + fail + ' check(s)' : 'smoke check passed') + '  (' + base + ')');
  process.exit(fail ? 1 : 0);
})().catch(function (e) { console.log('Could not reach ' + base + ': ' + e.message); process.exit(2); });
