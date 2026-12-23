// Regenerates lib/api/mock/fixtures_content.dart from the web mocks so both apps share content.
// Run from apps/mobile: node --experimental-strip-types tool/sync_mock_content.mts > lib/api/mock/fixtures_content.dart
import { ANNOUNCEMENTS, NEWS, ARTICLES, VASPS } from '../../web/src/mocks/fixtures/content.ts';
const toDart = (v: unknown, ind = ''): string => {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'string') return "'" + v.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\$/g, '\\$').replace(/\n/g, '\\n') + "'";
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (Array.isArray(v)) return '[\n' + v.map((x) => ind + '  ' + toDart(x, ind + '  ')).join(',\n') + ',\n' + ind + ']';
  return '{' + Object.entries(v as object).map(([k, x]) => `'${k}': ${toDart(x, ind)}`).join(', ') + '}';
};
console.log(`// GENERATED from apps/web/src/mocks/fixtures/content.ts so both apps share mock content.
// ignore_for_file: prefer_single_quotes, lines_longer_than_80_chars

const vasps = <Map<String, dynamic>>${toDart(VASPS)};

const articles = <Map<String, dynamic>>${toDart(ARTICLES)};

const announcements = <Map<String, dynamic>>${toDart(ANNOUNCEMENTS)};

const news = <Map<String, dynamic>>${toDart(NEWS)};`);
