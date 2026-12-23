#!/usr/bin/env node
// Builds lib/l10n/app_en.arb and app_hi.arb from l10n/strings.json, where each key holds
// both languages side by side: "key": ["English", "हिन्दी"] or "key": {"en": ..., "hi": ..., "description": ...}.
// {placeholders} become String parameters. Then run `flutter gen-l10n` (done by `flutter pub get`).
// Usage (from apps/mobile): node tool/l10n.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = JSON.parse(readFileSync(resolve(root, 'l10n/strings.json'), 'utf8'));
const en = { '@@locale': 'en' };
const hi = { '@@locale': 'hi' };
const problems = [];

for (const [key, v] of Object.entries(src)) {
  if (key.startsWith('//')) continue;
  const e = Array.isArray(v) ? v[0] : v.en;
  const h = Array.isArray(v) ? v[1] : v.hi;
  if (!/^[a-z][A-Za-z0-9]*$/.test(key)) problems.push(`bad key ${key}`);
  if (!e || !h) problems.push(`missing translation for ${key}`);
  const ph = [...new Set([...e.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))];
  const phHi = new Set([...h.matchAll(/\{(\w+)\}/g)].map((m) => m[1]));
  for (const p of ph) if (!phHi.has(p)) problems.push(`${key}: Hindi is missing {${p}}`);
  en[key] = e;
  hi[key] = h;
  const meta = {};
  if (!Array.isArray(v) && v.description) meta.description = v.description;
  if (ph.length) meta.placeholders = Object.fromEntries(ph.map((p) => [p, { type: 'String' }]));
  if (Object.keys(meta).length) en[`@${key}`] = meta;
}
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
writeFileSync(resolve(root, 'lib/l10n/app_en.arb'), JSON.stringify(en, null, 2) + '\n');
writeFileSync(resolve(root, 'lib/l10n/app_hi.arb'), JSON.stringify(hi, null, 2) + '\n');
console.log(`l10n: ${Object.keys(en).filter((k) => !k.startsWith('@')).length - 0} strings → lib/l10n/app_{en,hi}.arb`);
