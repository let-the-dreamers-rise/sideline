// Captures real Sideline pages at 1920x1080 @2x with the site's own fonts (Google Fonts is blocked here, so serve them locally).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const FS = path.join(__dirname, '../node_modules/@fontsource');
const OUT = path.join(__dirname, '../public/shots');
const BASE = process.env.BASE || 'http://localhost:3001';
const f = (p) => 'data:font/woff2;base64,' + fs.readFileSync(path.join(FS, p)).toString('base64');
const face = (fam, file, w, style = 'normal') => `@font-face{font-family:"${fam}";font-style:${style};font-weight:${w};font-display:block;src:url(${f(file)}) format("woff2")}`;
const CSS = [
  face('Instrument Serif', 'instrument-serif/files/instrument-serif-latin-400-normal.woff2', 400),
  face('Instrument Serif', 'instrument-serif/files/instrument-serif-latin-400-italic.woff2', 400, 'italic'),
  ...[400, 500, 600, 700].map((w) => face('Inter Tight', `inter-tight/files/inter-tight-latin-${w}-normal.woff2`, w)),
  ...[400, 500, 700].map((w) => face('JetBrains Mono', `jetbrains-mono/files/jetbrains-mono-latin-${w}-normal.woff2`, w)),
].join('\n');

async function page(b, w = 1920, h = 1080) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +(process.env.DSF || 2) });
  const p = await ctx.newPage();
  await p.route('**/fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: CSS }));
  await p.route('**/fonts.gstatic.com/**', (r) => r.abort());
  return { ctx, p };
}
const settle = async (p, ms) => { await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(ms); };
async function layout(p, sels) {
  return p.evaluate((sels) => Object.fromEntries(Object.entries(sels).map(([k, s]) => { const e = document.querySelector(s); if (!e) return [k, null]; const r = e.getBoundingClientRect(); return [k, { x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: r.height }]; })), sels);
}
module.exports = { page, settle, layout, OUT, BASE, chromium, CSS };
if (require.main === module) (async () => {
  const which = process.argv[2];
  const b = await chromium.launch();
  if (which === 'wallet') {
    const W = process.argv[3];
    const { p } = await page(b);
    await p.goto(`${BASE}/w/${W}`, { waitUntil: 'domcontentloaded' });
    await settle(p, 20000);
    await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(800);
    await p.screenshot({ path: `${OUT}/wallet-full.png`, fullPage: true });
    await p.screenshot({ path: `${OUT}/wallet-top.png` });
    const btn = p.locator('button', { hasText: 'Exit now' }).first();
    if (await btn.count()) {
      await btn.evaluate((e) => { e.closest('div.mt-3').parentElement.id = 'excard'; e.scrollIntoView({ block: 'center' }); });
      await p.waitForTimeout(600);
      await p.locator('#excard').screenshot({ path: `${OUT}/${process.env.PFX || ''}exit-before.png` });
      await p.screenshot({ path: `${OUT}/wallet-exit-before-view.png` });
      await btn.click();
      await p.getByText('Building the Solana').waitFor({ timeout: 5000 }).then(() => p.locator('#excard').screenshot({ path: `${OUT}/${process.env.PFX || ''}exit-building.png` })).catch(() => {});
      await p.getByText('Real exit transaction ready').waitFor({ timeout: 40000 }).catch((e) => console.log('no ready', e.message));
      await p.waitForTimeout(900);
      await p.locator('#excard').screenshot({ path: `${OUT}/${process.env.PFX || ''}exit-ready.png` });
      await p.screenshot({ path: `${OUT}/wallet-exit-view.png` });
      console.log(await p.locator('#excard').innerText());
    }
  }
  if (which === 'url') {
    const [_, __, ___, url, name, wait] = process.argv;
    const { p } = await page(b);
    await p.goto(BASE + url, { waitUntil: 'domcontentloaded' });
    await settle(p, +(wait || 8000));
    await p.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
  }
  await b.close();
})();
