// Renders public/og-image.png (1200x630) from scripts/og-image.html.
// Usage: node scripts/render-og.cjs   (app icons come from packages/design-tokens/logo)
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await p.goto('file://' + path.resolve(__dirname, 'og-image.html'));
  await p.screenshot({ path: path.resolve(__dirname, '../public/og-image.png') });
  await b.close();
})();
