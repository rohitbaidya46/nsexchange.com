#!/usr/bin/env node
// Builds openapi.yaml from src/types.ts (schemas) + routes.mjs (paths).
// The same openapi.yaml generates the Flutter client (openapi-generator dart-dio).
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createGenerator } from 'ts-json-schema-generator';
import YAML from 'yaml';
import { routes } from './routes.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const gen = createGenerator({ path: resolve(here, 'src/types.ts'), tsconfig: resolve(here, 'tsconfig.json'), type: '*', expose: 'export', topRef: true, jsDoc: 'extended', skipTypeCheck: true });
const defs = gen.createSchema('*').definitions ?? {};

const safe = (n) => n.replace(/[^A-Za-z0-9._-]/g, '_');
const fix = (node) => {
  if (Array.isArray(node)) return node.map(fix);
  if (node && typeof node === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(node)) {
      if (k === 'items' && Array.isArray(v)) out.prefixItems = fix(v); // TS tuples → JSON Schema 2020-12
      else if (k === '$ref') out.$ref = '#/components/schemas/' + safe(decodeURIComponent(v.replace('#/definitions/', '')));
      else out[k] = fix(v);
    }
    return out;
  }
  return node;
};
const schemas = {};
for (const [name, s] of Object.entries(defs)) {
  if (/^Ws|Page</.test(name)) continue; // WebSocket types go to asyncapi.yaml; pages are built below
  schemas[safe(name)] = fix(s);
}

const ref = (n) => ({ $ref: `#/components/schemas/${n}` });
const page = (item) => {
  const n = `Page_${item}`;
  schemas[n] ??= { type: 'object', required: ['items', 'nextCursor'], properties: { items: { type: 'array', items: ref(item) }, nextCursor: { type: ['string', 'null'] }, total: { type: 'number' } } };
  return ref(n);
};
const schemaFor = (t) => {
  if (!t) return null;
  if (t === 'string[]') return { type: 'array', items: { type: 'string' } };
  const m = t.match(/^Page<(\w+)>$/);
  if (m) return page(m[1]);
  if (t.endsWith('[]')) return { type: 'array', items: ref(t.slice(0, -2)) };
  if (!schemas[t] && t !== 'string') throw new Error(`Unknown type in routes.mjs: ${t}`);
  return t === 'string' ? { type: 'string' } : ref(t);
};

const paths = {};
for (const [method, path, tag, summary, req, res, opts = {}] of routes) {
  const params = [...path.matchAll(/\{(\w+)\}/g)].map(([, n]) => ({ name: n, in: 'path', required: true, schema: { type: 'string' } }));
  for (const [n, t] of Object.entries(opts.query ?? {})) params.push({ name: n, in: 'query', required: false, schema: t === 'string' || t === 'Decimal' ? { type: 'string' } : ref(t) });
  if (/^(get|delete)$/.test(method) && /history|p2p\/orders$|notifications$|orders\/history/.test(path) && res?.startsWith('Page<')) {
    params.push({ name: 'cursor', in: 'query', schema: { type: 'string' } }, { name: 'from', in: 'query', schema: { type: 'string', format: 'date' } }, { name: 'to', in: 'query', schema: { type: 'string', format: 'date' } });
  }
  if (opts.reauth) params.push({ name: 'X-Reauth-Token', in: 'header', required: true, description: 'From POST /auth/reauth (2FA + OTP step-up).', schema: { type: 'string' } });
  const status = String(opts.status ?? 200);
  const op = {
    tags: [tag],
    summary,
    operationId: (method + path).replace(/\{(\w+)\}/g, 'By_$1').replace(/[^A-Za-z0-9]+(.)?/g, (_, c) => (c ? c.toUpperCase() : '')),
    ...(params.length ? { parameters: params } : {}),
    ...(opts.auth === false ? { security: [] } : {}),
    responses: {
      [status]: opts.binary
        ? { description: 'File download', content: Object.fromEntries(['text/csv', 'application/pdf'].map((t) => [t, { schema: { type: 'string', format: 'binary' } }])) }
        : res ? { description: 'OK', content: { 'application/json': { schema: schemaFor(res) } } } : { description: 'OK' },
      ...(opts.auth === false ? {} : { 401: { $ref: '#/components/responses/Unauthorized' } }),
      400: { $ref: '#/components/responses/BadRequest' },
      429: { $ref: '#/components/responses/RateLimited' },
    },
  };
  if (opts.multipart) op.requestBody = { required: true, content: { 'multipart/form-data': { schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' }, text: { type: 'string' } } } } } };
  else if (req) op.requestBody = { required: true, content: { 'application/json': { schema: schemaFor(req) } } };
  (paths['/api' + path] ??= {})[method] = op;
}

const TAGS = {
  system: 'Server time and remote config / feature flags',
  waitlist: 'Pre-launch waitlist',
  auth: 'Sign-up, login, OTP, TOTP 2FA, OAuth, step-up re-auth',
  devices: 'Push notification device registration',
  kyc: 'PAN, second ID, liveness, location, profile, bank penny drop',
  market: 'Public market data',
  spot: 'Spot orders (INR and USDT books)',
  swap: 'Instant Swap at a locked quote; spread in the rate, no separate fee',
  sell: 'Sell crypto to own bank account by IMPS',
  p2p: 'USDT/INR P2P marketplace with escrow, chat and disputes',
  otc: 'OTC desk requests',
  wallet: 'One wallet: balances, INR and crypto deposits/withdrawals, Travel Rule',
  'payment-methods': 'Verified bank accounts and UPI IDs',
  history: 'History, TDS and reports',
  account: 'Profile, security, sessions, API keys, notification settings',
  notifications: 'Notification centre',
  content: 'Help centre, support tickets, institutional enquiries',
};
const err = (d) => ({ description: d, content: { 'application/json': { schema: ref('ApiErrorBody') } } });
const doc = {
  openapi: '3.1.0',
  info: {
    title: 'NS Exchange client API',
    version: '0.1.0',
    description: 'Contract shared by the NS Exchange web and mobile apps. GENERATED by packages/api-spec/build.mjs from src/types.ts and routes.mjs; do not edit by hand.\n\nConventions: amounts are decimal strings, timestamps ISO-8601 UTC. Web uses an httpOnly session cookie + X-CSRF-Token; mobile uses a bearer access token with refresh. Sensitive actions need X-Reauth-Token.',
    contact: { name: 'NS Exchange', email: 'support@ns.exchange' },
    license: { name: 'Proprietary – Nuvsera Technology Pvt Ltd', identifier: 'LicenseRef-Proprietary' },
  },
  servers: [{ url: 'https://nsexchange.com', description: 'Production (same origin)' }],
  security: [{ session: [] }, { bearer: [] }],
  tags: [...new Set(routes.map((r) => r[2]))].map((name) => ({ name, description: TAGS[name] })),
  paths,
  components: {
    securitySchemes: {
      session: { type: 'apiKey', in: 'cookie', name: 'ns_session', description: 'Web: httpOnly session cookie (CSRF header required on writes).' },
      bearer: { type: 'http', scheme: 'bearer', description: 'Mobile: short-lived access token kept in secure storage.' },
    },
    responses: { Unauthorized: err('Not signed in or session expired'), BadRequest: err('Validation failed (fieldErrors)'), RateLimited: err('Too many requests (retryAfterSec)') },
    schemas,
  },
};
writeFileSync(resolve(here, 'openapi.yaml'), '# GENERATED by packages/api-spec/build.mjs. Do not edit.\n' + YAML.stringify(doc, { aliasDuplicateObjects: false, lineWidth: 0 }));
console.log(`openapi.yaml: ${Object.keys(paths).length} paths, ${Object.keys(schemas).length} schemas`);
