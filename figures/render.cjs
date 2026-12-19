// Renders the publication figures into ../assets/publications/<name>.webp (1920 × 1280).
// Usage: npm install && node render.cjs [name ...]   (default: all five)
// Needs Google Chrome installed; three.js and the fonts are loaded from CDNs.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const FIGURES = ['nativerefine', 'mappano3d', 'registration', 'tooth-reconstruction', 'ms-segmentation'];
const OUT = path.join(__dirname, '..', 'assets', 'publications');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

const server = http.createServer((req, res) => {
  const file = path.join(__dirname, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!file.startsWith(__dirname) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

(async () => {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : FIGURES;
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--use-angle=swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 700 }, deviceScaleFactor: 2 });
  try {
    for (const name of names) {
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(`${base}/${name}.html`, { waitUntil: 'networkidle' });
      await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
      await page.evaluate(() => document.fonts.ready);
      const png = await page.locator('#stage').screenshot();
      // Encode WebP in the browser so no image library is needed.
      const webp = await page.evaluate(async b64 => {
        const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
        c.getContext('2d').drawImage(img, 0, 0);
        return c.toDataURL('image/webp', 0.86).split(',')[1];
      }, png.toString('base64'));
      fs.writeFileSync(path.join(OUT, `${name}.webp`), Buffer.from(webp, 'base64'));
      console.log(`${name}.webp`, errors.length ? `errors: ${errors.join('; ')}` : 'ok');
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
