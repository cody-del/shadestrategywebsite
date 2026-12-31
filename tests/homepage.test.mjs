import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { listPages, pagePath } from '../scripts/pages.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (file) => readFileSync(root + file, 'utf8');
const home = read('index.html');
const section = (id) => home.match(new RegExp(`<section[^>]*id="${id}"[\\s\\S]*?</section>`))?.[0] ?? '';
const plain = (html) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

test('the homepage leads with proof and the AI tools, then services', () => {
  const ids = [...home.matchAll(/<section[^>]*\bid="([^"]+)"/g)].map((m) => m[1]).filter((id) => id !== 'tool-bundle');
  assert.deepEqual(ids, ['proof', 'ai-tools', 'ways-to-work', 'services', 'about-me', 'questions', 'ebook', 'inquiry']);
  assert.ok(!/id="contact"/.test(home), 'the repeated Get in touch bar is gone');
  assert.ok(home.indexOf('class="hero"') < home.indexOf('id="proof"'));
});

// The two quotes and four logos the Webflow homepage already published (Emil OK'd showing them, 2026-11-25).
const QUOTES = [
  ['Cody with Shade Strategy built us a great looking site that actually brings in customers. They streamlined our backend systems and got us to the top of Google Maps, the phone’s been ringing nonstop. Highly recommend!', 'Tom Shinn', 'The Shutter Factory'],
  ['Shade Strategy built us an amazing site that not only looks great but converts visitors into consultations. They also helped automate our review process, boosting our online presence and credibility. Couldn’t be happier!', 'Todd D.', 'Five Day Plantation Shutters'],
];
const CLIENT_LOGOS = ['The Shutter Factory', 'Beautiful Blinds and Shades', 'Isla Shades', '5 Day Plantation Shutters'];

test('the proof strip shows the published client quotes word for word, with names', () => {
  const proof = section('proof');
  const text = plain(proof);
  for (const [quote, name, business] of QUOTES) {
    assert.ok(text.includes(quote), quote.slice(0, 40));
    assert.ok(text.includes(name) && text.includes(business), name);
  }
  assert.equal((proof.match(/<blockquote/g) || []).length, 2);
  assert.match(proof, /href="\.\/results\/"/);
});

test('the proof strip shows the four client logos, each named, from this site', () => {
  const proof = section('proof');
  for (const client of CLIENT_LOGOS) {
    assert.match(proof, new RegExp(`<img src="\\./assets/clients/[a-z0-9-]+\\.webp" width="\\d+" height="\\d+" alt="${client}"`), client);
  }
  for (const m of proof.matchAll(/src="\.\/(assets\/clients\/[^"]+)"/g)) assert.ok(existsSync(root + m[1]), m[1]);
});

test('Two Ways One System names the AI tools first', () => {
  const ways = section('ways-to-work');
  assert.ok(ways.includes('<h3>AI Tools</h3>') && ways.indexOf('<h3>AI Tools</h3>') < ways.indexOf('<h3>Individual Services</h3>'));
});

test('the AI tool cards show their link without a Learn more toggle', () => {
  const tools = section('ai-tools');
  assert.ok(!tools.includes('tool-details'), 'no Learn more toggles');
  const cards = [...tools.matchAll(/<li class="offering tool-card">([\s\S]*?)<\/li>/g)].map((m) => m[1]);
  assert.equal(cards.length, 5);
  for (const card of cards) assert.match(card, /<a class="action-link" href="[^"]+"/);
});

test('the Google Ads price says which product it is for', () => {
  for (const page of ['index.html', 'services/index.html']) {
    const html = read(page);
    const card = [...html.matchAll(/<li class="offering">([\s\S]*?)<\/li>/g)].map((m) => m[1]).find((c) => c.includes('<h3>Google Ads</h3>'));
    assert.ok(card.includes('Managed campaigns are quoted on a strategy call.'), page);
  }
});

test('the announcement is a single static line, not a scrolling button', () => {
  for (const page of listPages(root)) {
    const html = read(page);
    if (!html.includes('class="site-header"')) continue;
    assert.ok(!html.includes('<button class="nav-announcement"'), `${page}: scrolling button`);
    assert.ok(!html.includes('announcement-copy'), `${page}: marquee markup`);
    assert.match(html, /<p class="nav-announcement">AI tools built for window treatment businesses\. <a href="\/#ai-tools">See the tools<\/a><\/p>/, page);
  }
  assert.ok(!read('navigation.js').includes('nav-announcement'), 'navigation.js no longer drives the marquee');
});

test('the brand font is preloaded and has a size-matched fallback', () => {
  for (const page of listPages(root)) {
    assert.ok(read(page).includes('<link rel="preload" href="/assets/hanken-grotesk-latin.woff2" as="font" type="font/woff2" crossorigin>'), page);
  }
  const css = read('styles.css');
  assert.match(css, /@font-face \{\s*font-family: "Hanken Grotesk Fallback";\s*src: local\("Arial"\);\s*size-adjust: \d+(\.\d+)?%;/);
  assert.match(css, /font-family: "Hanken Grotesk", "Hanken Grotesk Fallback", "Helvetica Neue", sans-serif;/);
});

test('each landmark on the Full Service page has its own name', () => {
  const html = read('full-service/index.html');
  const wrap = html.match(/<div class="compare-wrap"[^>]*>/)[0];
  assert.match(wrap, /role="region"/);
  assert.match(wrap, /tabindex="0"/);
  assert.ok(!wrap.includes('aria-labelledby="compare-title"'), 'shares the section label');
  assert.match(wrap, /aria-label="Package comparison table"/);
});

test('pages reflow at 320px: long words wrap and the strategy-call grid can shrink', () => {
  const css = read('styles.css');
  assert.match(css, /\.article-body \{[^}]*overflow-wrap: break-word;/);
  assert.match(read('strategy-call/index.html'), /\.strategy-layout\{display:grid;grid-template-columns:minmax\(0,1fr\);/);
  // Two answer columns only where whole words fit; one column on the narrowest phones.
  const call = read('strategy-call/index.html');
  assert.match(call, /\.ss-choices-compact,\.strategy-form \.ss-choices-three\{grid-template-columns:minmax\(0,1fr\)\}/);
  assert.match(call, /@media \(min-width:360px\)\{\.strategy-form \.ss-choices-compact,\.strategy-form \.ss-choices-three\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)\}\}/);
  assert.ok(!call.includes('.ss-lf-opt span{min-width:0}'), 'no mid-word breaks');
});

test('the terms are linked in every footer and beside the SMS opt-in', () => {
  for (const page of listPages(root)) {
    const html = read(page);
    const footer = html.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)?.[0];
    if (!footer) continue;
    assert.match(footer, /<a href="[^"]*published\/terms-and-conditions">Terms and Conditions<\/a>/, page);
  }
  assert.match(read('strategy-call/index.html'), /<p class="ss-privacy">[^]*?privacy-policy">Privacy Policy<\/a>[^<]*<a href="[^"]*terms-and-conditions">Terms and Conditions<\/a>/);
});

test('the headline leads with AI and keeps the search phrases', () => {
  assert.match(home, /<h1 id="hero-title">AI marketing for window treatment companies\.<\/h1>/);
  assert.match(home, /<title>AI Window Treatment Marketing Agency \| Shade Strategy<\/title>/);
});

test('every footer offers the phone number as a tap-to-call link', () => {
  for (const page of listPages(root)) {
    const html = read(page);
    const footer = html.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)?.[0];
    if (!footer) continue;
    assert.ok(footer.includes('<a href="tel:+16157957515">(615) 795-7515</a>'), page);
  }
  assert.ok(read('strategy-call/index.html').includes('or call <a href="tel:+16157957515">(615) 795-7515</a>'));
});

test('the SMS consent follows the current website’s wording', () => {
  const call = read('strategy-call/index.html');
  assert.ok(call.includes('<span>I agree to receive SMS messages from Shade Strategy related to my inquiries, appointments, and services. Message frequency varies. Message and data rates may apply. Reply STOP to unsubscribe or HELP for help. Consent isn’t a condition of purchase.</span>'));
  assert.match(call, /<input type="checkbox" id="ss-lf-smsAgreed" name="smsAgreed" value="yes">/, 'unchecked and optional');
});

test('every menu opens with the AI tools, and each link lands on a real section', () => {
  for (const page of listPages(root)) {
    const nav = read(page).match(/<nav class="site-nav"[\s\S]*?<\/nav>/)?.[0];
    if (!nav) continue;
    assert.ok(nav.indexOf('id="ai-tools-menu"') > 0 && nav.indexOf('id="ai-tools-menu"') < nav.indexOf('id="services-menu"'), page);
    const menu = nav.match(/id="ai-tools-menu"[\s\S]*?<\/details>/)[0];
    const links = [...menu.matchAll(/href="([^"]+)"/g)].map((m) => new URL(m[1], `https://x.test${pagePath(page)}`));
    assert.equal(links.length, 5, page);
    for (const url of links) {
      const target = read(`${url.pathname.slice(1)}index.html`);
      if (url.hash) assert.ok(target.includes(`id="${url.hash.slice(1)}"`), `${page}: ${url.pathname}${url.hash}`);
    }
  }
});

test('no page still calls the AI tools Machine Learning', () => {
  for (const page of listPages(root)) assert.ok(!/machine learning/i.test(read(page)), page);
});

test('the share title and description match the page title and description', () => {
  const meta = (key) => home.match(new RegExp(`<meta (?:name|property)="${key}" content="([^"]*)"`))[1];
  assert.equal(meta('og:title'), home.match(/<title>([^<]*)<\/title>/)[1]);
  assert.equal(meta('og:description'), meta('description'));
});

test('the questions section answers the four questions, each with a next step', () => {
  const cards = [...section('questions').matchAll(/<li class="offering">([\s\S]*?)<\/li>/g)].map((m) => m[1]);
  assert.deepEqual(cards.map((card) => plain(card.match(/<h3>[\s\S]*?<\/h3>/)[0])), [
    'What does window treatment marketing include?',
    'What does the AI do?',
    'Who checks the AI’s work?',
    'Can your team run it for us?',
  ]);
  for (const card of cards) assert.match(card, /<a class="action-link" href="\.\/[^"]+"/);
});

test('the phone menu stays closed while navigation.js loads, and opens without JavaScript', () => {
  const css = read('styles.css');
  const rule = css.match(/@media \(max-width: 63rem\) and \(scripting: enabled\) \{([\s\S]*?)\n\}/)?.[1] ?? '';
  assert.match(rule, /\.site-nav:not\(\[data-menu-ready\]\) \.main-menu \{ display: none; \}/);
});
