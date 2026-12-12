// Renders public/og-image.png (1200x630) and public/apple-touch-icon.png from HTML.
// Usage: node scripts/render-og.cjs
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await p.goto('file://' + path.resolve(__dirname, 'og-image.html'));
  await p.screenshot({ path: path.resolve(__dirname, '../public/og-image.png') });
  const i = await b.newPage({ viewport: { width: 180, height: 180 }, deviceScaleFactor: 1 });
  await i.setContent('<body style="margin:0"><svg width="180" height="180" viewBox="0 0 32 32">' + (await p.$eval('.brand svg', (s) => s.innerHTML)).replace('rx="8"', 'rx="0"') + '</svg></body>');
  await i.screenshot({ path: path.resolve(__dirname, '../public/apple-touch-icon.png') });
  await b.close();
})();
