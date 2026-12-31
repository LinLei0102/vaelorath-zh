// Extract visible text nodes of static SEO pages (prerendered HTML) for localization.
import { chromium } from 'playwright';
import fs from 'node:fs';

const ROUTES = ['/alternatives/', '/alternatives/tanoth/', '/alternatives/gladiatus/', '/alternatives/bitefight/', '/alternatives/battleknight/', '/alternatives/shakes-and-fidget/', '/best-medieval-browser-rpgs/'];
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US' });
const page = await ctx.newPage();
const out = {};
for (const rt of ROUTES) {
  await page.goto('https://vaelorath.com' + rt, { waitUntil: 'networkidle', timeout: 45000 });
  await page.waitForTimeout(600);
  const data = await page.evaluate(() => {
    const set = new Set();
    const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = tw.nextNode())) {
      const p = n.parentElement; if (!p) continue;
      if (p.closest('script,style,noscript,template,svg')) continue;
      const t = (n.nodeValue || '').replace(/\s+/g, ' ').trim();
      if (t.length < 2 || !/[A-Za-z]{2}/.test(t)) continue;
      if (!/[a-z]/.test(t)) continue; // ALLCAPS handled separately
      set.add(t);
    }
    return { title: document.title, nodes: [...set], fullText: document.body.innerText };
  });
  out[rt] = data;
  console.log(rt, 'title:', data.title, '| nodes', data.nodes.length, 'chars', data.nodes.join('').length);
}
fs.writeFileSync('build/seo_pages.json', JSON.stringify(out, null, 1));
await browser.close();
