import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { decodeEntities } from '../scripts/extract-seo.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (file) => readFileSync(root + file, 'utf8');
const plain = (html) => decodeEntities(html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const section = (html, id) => html.match(new RegExp(`<section[^>]*id="${id}"[\\s\\S]*?</section>`))?.[0] ?? '';

// Each page has one main phrase. The homepage alone is aimed at "window treatment marketing".
const PAGES = [
  { file: 'services/window-treatment-seo/index.html', phrase: 'window treatment seo', blog: 'why-window-treatment-companies-need-seo', related: 'google-ads-for-window-treatment-companies/', ai: 'ai-seo' },
  { file: 'services/google-ads-for-window-treatment-companies/index.html', phrase: 'google ads for window treatment companies', blog: 'how-to-increase-revenue-for-your-window-treatment-business', related: 'window-treatment-seo/', ai: 'ai-google-ads' },
  { file: 'services/chatgpt-ads-for-window-treatment-companies/index.html', phrase: 'chatgpt ads for window treatment companies', blog: 'chatgpt-for-window-treatment-businesses', related: 'google-ads-for-window-treatment-companies/', ai: null },
];

for (const { file, phrase, blog, related, ai } of PAGES) {
  test(`${file} uses its main phrase in the title, H1, description and opening`, () => {
    const html = read(file);
    const opening = html.match(/<h1\b[\s\S]*?<\/h1>\s*<p>([\s\S]*?)<\/p>/)[1];
    for (const [name, text] of [
      ['title', html.match(/<title>([\s\S]*?)<\/title>/)[1]],
      ['H1', html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)[1]],
      ['description', html.match(/<meta name="description" content="([^"]*)"/)[1]],
      ['opening', opening],
    ]) assert.ok(plain(text).toLowerCase().includes(phrase), `${name}: ${text}`);
  });

  test(`${file} answers four buyer questions and links to a post, a service and the strategy call`, () => {
    const html = read(file);
    const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
    const questions = section(html, 'questions');
    const asked = [...questions.matchAll(/<h3>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>/g)];
    assert.equal(asked.length, 4);
    for (const [, q, a] of asked) {
      assert.match(plain(q), /\?$/);
      assert.ok(plain(a).split(' ').length <= 60, `short answer: ${plain(q)}`);
    }
    assert.ok(main.includes(`/blog/${blog}"`), 'blog post');
    assert.ok(main.includes(`/services/${related}"`), 'related service');
    assert.ok(main.includes('/strategy-call/"'), 'strategy call');
    if (ai) assert.ok(main.includes(`href="#${ai}"`) && main.includes(`id="${ai}"`), 'AI section link');
  });
}

test('the SEO and Google Ads pages show the AI option before the managed one', () => {
  const seo = plain(section(read(PAGES[0].file), 'ways-to-run-seo'));
  assert.ok(seo.indexOf('AI SEO') >= 0 && seo.indexOf('AI SEO') < seo.indexOf('Managed SEO'));
  const ads = read(PAGES[1].file);
  const ways = plain(section(ads, 'ways-to-run-ppc'));
  assert.ok(ways.indexOf('AI Google Ads') < ways.indexOf('Managed Google Ads'));
  assert.ok(ads.indexOf('id="ai-google-ads"') < ads.indexOf('id="managed-google-ads"'));
});

test('the money pages repeat the published prices exactly', () => {
  const full = plain(read('full-service/index.html'));
  assert.ok(full.includes('$795') && full.includes('ChatGPT Ads (beta), $300 a month'));
  assert.ok(plain(read('index.html')).includes('AI Google Ads $399 /mo + $299 setup'));
  const prices = (file) => [...new Set(plain(read(file)).match(/\$[\d,]+/g))].sort();
  assert.deepEqual(prices(PAGES[0].file), ['$795']);
  assert.deepEqual(prices(PAGES[1].file), ['$299', '$399']);
  assert.deepEqual(prices(PAGES[2].file), ['$300']);
});

test('the ChatGPT ad example says it is made up and fits OpenAI’s limits', () => {
  const example = section(read(PAGES[2].file), 'example-ad');
  assert.match(plain(example), /We made this example up/);
  assert.ok(plain(example.match(/<h3>([\s\S]*?)<\/h3>/)[1]).length <= 50);
  assert.ok(plain(example.match(/<blockquote>([\s\S]*?)<\/blockquote>/)[1]).length <= 100);
});

test('the retailers page puts the AI tools before Full Service', () => {
  const plan = section(read('industries/marketing-for-window-treatment-retailers/index.html'), 'retailer-plan');
  assert.ok(plan.indexOf('<h3>AI Tools</h3>') > 0 && plan.indexOf('<h3>AI Tools</h3>') < plan.indexOf('<h3>Full Service</h3>'));
  assert.ok(plain(plan).includes('For retailers doing $50,000 or more a month in sales.'));
});
