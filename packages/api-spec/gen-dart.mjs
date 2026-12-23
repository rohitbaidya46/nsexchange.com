#!/usr/bin/env node
// Generates the Flutter API client from openapi.yaml:
//   apps/mobile/lib/api/generated/models.g.dart  – one Dart class / enum per schema
//   apps/mobile/lib/api/generated/api.g.dart     – NsApi, one method per operation (dio)
// Run with `npm run api` (after build.mjs). No build_runner needed in the app.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

const here = dirname(fileURLToPath(import.meta.url));
const spec = YAML.parse(readFileSync(resolve(here, 'openapi.yaml'), 'utf8'));
const schemas = spec.components.schemas;
const outDir = resolve(here, '../../apps/mobile/lib/api/generated');

// Words a class field or parameter can't be called; enums also can't use name/index/values.
const RESERVED = new Set(['in', 'is', 'new', 'class', 'default', 'enum', 'switch', 'case', 'return', 'final', 'const', 'var', 'void', 'null', 'true', 'false', 'this', 'super', 'with', 'do', 'if', 'else', 'for', 'while', 'try', 'catch', 'throw', 'assert', 'extends', 'rethrow', 'continue', 'break', 'hashCode', 'runtimeType', 'toString', 'noSuchMethod']);
const ENUM_RESERVED = new Set(['name', 'index', 'values']);
const camel = (s) => s.replace(/[^A-Za-z0-9]+(.)?/g, (_, c) => (c ? c.toUpperCase() : ''));
const pascal = (s) => { const c = camel(s); return c.charAt(0).toUpperCase() + c.slice(1); };
const ident = (s, forEnum = false) => {
  let c = camel(/^[A-Z0-9_]+$/.test(s) ? s.toLowerCase() : s);
  c = c.charAt(0).toLowerCase() + c.slice(1);
  if (/^\d/.test(c)) c = 'v' + c;
  if (RESERVED.has(c) || (forEnum && ENUM_RESERVED.has(c))) c += '_';
  return c;
};
const refName = (r) => r.replace('#/components/schemas/', '');
const doc = (d, indent = '') => (d ? d.split('\n').map((l) => `${indent}/// ${l}`).join('\n') + '\n' : '');

const out = [];          // model code blocks
const emitted = new Set();

/** Kind of a named schema: alias (typedef), enum, class, union, tuple. */
function kindOf(name) {
  const s = schemas[name];
  if (s.enum) return 'enum';
  if (s.anyOf) return 'union';
  if (s.prefixItems) return 'tuple';
  if (s.type === 'object') return 'class';
  return 'alias';
}

/** Returns { t: Dart type (without ?), from(e), to(e), nullable } for a schema. */
function typeOf(s, ctx) {
  if (!s) return { t: 'Object', from: (e) => e, to: (e) => e, nullable: true };
  if (s.anyOf) {
    const nonNull = s.anyOf.filter((x) => x.type !== 'null');
    if (nonNull.length === 1) return { ...typeOf(nonNull[0], ctx), nullable: true };
    throw new Error(`Inline union not supported at ${ctx}`);
  }
  if (Array.isArray(s.type)) {
    const t = s.type.filter((x) => x !== 'null');
    return { ...typeOf({ ...s, type: t[0] }, ctx), nullable: s.type.includes('null') };
  }
  if (s.$ref) {
    const n = refName(s.$ref);
    const k = kindOf(n);
    const base = schemas[n];
    if (k === 'alias') return typeOf({ ...base, description: undefined }, ctx);
    const D = pascal(n);
    if (k === 'enum') return { t: D, from: (e) => `${D}.fromJson(${e} as String)`, to: (e) => `${e}.value` };
    if (k === 'tuple') return { t: D, from: (e) => `${D}.fromJson(${e} as List<dynamic>)`, to: (e) => `${e}.toJson()` };
    return { t: D, from: (e) => `${D}.fromJson(${e} as Map<String, dynamic>)`, to: (e) => `${e}.toJson()` };
  }
  if (s.enum) {
    // Inline enum: generate a named enum from the context.
    const n = pascal(ctx);
    emitEnum(n, s);
    return { t: n, from: (e) => `${n}.fromJson(${e} as String)`, to: (e) => `${e}.value` };
  }
  switch (s.type) {
    case 'string': return { t: 'String', from: (e) => `${e} as String`, to: (e) => e };
    case 'boolean': return { t: 'bool', from: (e) => `${e} as bool`, to: (e) => e };
    case 'integer': return { t: 'int', from: (e) => `(${e} as num).toInt()`, to: (e) => e };
    case 'number': return { t: 'num', from: (e) => `${e} as num`, to: (e) => e };
    case 'array': {
      if (s.prefixItems) return { t: 'List<dynamic>', from: (e) => `${e} as List<dynamic>`, to: (e) => e };
      const it = typeOf(s.items, ctx + 'Item');
      const itT = it.t + (it.nullable ? '?' : '');
      return {
        t: `List<${itT}>`,
        from: (e) => `(${e} as List<dynamic>).map((x) => ${it.nullable ? `x == null ? null : ${it.from('x')}` : it.from('x')}).toList()`,
        to: (e) => (it.to('x') === 'x' ? e : `${e}.map((x) => ${it.nullable ? `x?.let((x) => ${it.to('x')})` : it.to('x')}).toList()`),
      };
    }
    case 'object': {
      if (s.properties && Object.keys(s.properties).length) {
        const n = pascal(ctx);
        emitClass(n, s);
        return { t: n, from: (e) => `${n}.fromJson(${e} as Map<String, dynamic>)`, to: (e) => `${e}.toJson()` };
      }
      if (s.additionalProperties && typeof s.additionalProperties === 'object') {
        const v = typeOf(s.additionalProperties, ctx + 'Value');
        const vT = v.t + (v.nullable ? '?' : '');
        return {
          t: `Map<String, ${vT}>`,
          from: (e) => `(${e} as Map<String, dynamic>).map((k, v) => MapEntry(k, ${v.nullable ? `v == null ? null : ${v.from('v')}` : v.from('v')}))`,
          to: (e) => (v.to('v') === 'v' ? e : `${e}.map((k, v) => MapEntry(k, ${v.to('v')}))`),
        };
      }
      return { t: 'Map<String, dynamic>', from: (e) => `${e} as Map<String, dynamic>`, to: (e) => e };
    }
    default:
      return { t: 'Object', from: (e) => e, to: (e) => e, nullable: true };
  }
}

function emitEnum(name, s) {
  if (emitted.has(name)) return;
  emitted.add(name);
  const vals = s.enum.map((v) => ({ v, id: ident(String(v), true) }));
  out.push(`${doc(s.description)}enum ${name} {
${vals.map(({ v, id }) => `  ${id}(${JSON.stringify(String(v))})`).join(',\n')};

  const ${name}(this.value);
  final String value;

  static ${name} fromJson(String json) =>
      values.firstWhere((e) => e.value == json, orElse: () => throw FormatException('Unknown ${name}: $json'));

  String toJson() => value;
}
`);
}

function fieldsOf(name, s) {
  const req = new Set(s.required ?? []);
  return Object.entries(s.properties ?? {}).map(([k, p]) => {
    // A `const: true` boolean is a required acknowledgement (consent, terms): the caller must pass it.
    if (p.const === true && p.type === 'boolean') return { k, id: ident(k), t: typeOf({ type: 'boolean' }, ''), nullable: false, required: true, description: p.description };
    if (p.const !== undefined) return { k, id: ident(k), const: p.const };
    const t = typeOf(p, name + pascal(k));
    const nullable = t.nullable || !req.has(k);
    return { k, id: ident(k), t, nullable, required: req.has(k), description: p.description };
  });
}

function classBody(name, fields, { extendsClass, discriminator } = {}) {
  const real = fields.filter((f) => f.const === undefined);
  const consts = fields.filter((f) => f.const !== undefined);
  const decl = real.map((f) => `${doc(f.description, '  ')}  final ${f.t.t}${f.nullable ? '?' : ''} ${f.id};`).join('\n');
  const ctor = real.length
    ? `  const ${name}({\n${real.map((f) => `    ${f.nullable && !f.required ? '' : 'required '}this.${f.id},`).join('\n')}\n  });`
    : `  const ${name}();`;
  const fromJson = `  factory ${name}.fromJson(Map<String, dynamic> json) => ${name}(\n${real
    .map((f) => {
      const e = `json[${JSON.stringify(f.k)}]`;
      return `        ${f.id}: ${f.nullable ? `${e} == null ? null : ${f.t.from(e)}` : f.t.from(e)},`;
    })
    .join('\n')}\n      );`;
  const toJson = `  ${extendsClass ? '@override\n  ' : ''}Map<String, dynamic> toJson() => {\n${[
    ...consts.map((f) => `        ${JSON.stringify(f.k)}: ${JSON.stringify(f.const)},`),
    ...real.map((f) => {
      const v = f.t.to(f.id);
      if (!f.nullable) return `        ${JSON.stringify(f.k)}: ${v},`;
      if (f.required) return `        ${JSON.stringify(f.k)}: ${v === f.id ? f.id : `${f.id} == null ? null : ${v.replaceAll(f.id, `${f.id}!`)}`},`;
      return `        if (${f.id} != null) ${JSON.stringify(f.k)}: ${v === f.id ? f.id : v.replaceAll(f.id, `${f.id}!`)},`;
    }),
  ].join('\n')}\n      };`;
  return `${decl}${decl ? '\n\n' : ''}${ctor}\n\n${fromJson}\n\n${toJson}`;
}

function emitClass(name, s) {
  if (emitted.has(name)) return;
  emitted.add(name);
  const fields = fieldsOf(name, s);
  out.push(`${doc(s.description)}class ${name} {\n${classBody(name, fields)}\n}\n`);
}

function emitUnion(name, s) {
  emitted.add(name);
  const variants = s.anyOf;
  const disc = Object.keys(variants[0].properties).find((k) => variants.every((v) => v.properties?.[k]?.const !== undefined));
  if (!disc) throw new Error(`Union ${name} has no discriminator`);
  const subs = variants.map((v) => ({ v, sub: name + pascal(String(v.properties[disc].const)) }));
  out.push(`${doc(s.description)}sealed class ${name} {
  const ${name}();

  factory ${name}.fromJson(Map<String, dynamic> json) => switch (json[${JSON.stringify(disc)}]) {
${subs.map(({ v, sub }) => `        ${JSON.stringify(v.properties[disc].const)} => ${sub}.fromJson(json),`).join('\n')}
        final other => throw FormatException('Unknown ${name}.${disc}: $other'),
      };

  Map<String, dynamic> toJson();
}
`);
  for (const { v, sub } of subs) {
    emitted.add(sub);
    // A `const: true` boolean is a required acknowledgement, not the discriminator: keep it as a field.
    const props = { ...v.properties };
    const fields = fieldsOf(sub, { ...v, properties: props }).map((f) =>
      f.const === true && f.k !== disc ? { k: f.k, id: f.id, t: typeOf({ type: 'boolean' }, ''), nullable: false, required: true } : f,
    );
    out.push(`class ${sub} extends ${name} {\n${classBody(sub, fields, { extendsClass: name })}\n}\n`);
  }
}

function emitTuple(name, s) {
  emitted.add(name);
  const items = s.prefixItems.map((it, i) => ({ id: ident(it.title ?? `item${i}`), t: typeOf(it, name + i) }));
  out.push(`${doc(s.description)}class ${name} {
${items.map((f) => `  final ${f.t.t} ${f.id};`).join('\n')}

  const ${name}(${items.map((f) => `this.${f.id}`).join(', ')});

  factory ${name}.fromJson(List<dynamic> json) => ${name}(${items.map((f, i) => f.t.from(`json[${i}]`)).join(', ')});

  List<dynamic> toJson() => [${items.map((f) => f.t.to(f.id)).join(', ')}];
}
`);
}

const aliases = [];
for (const name of Object.keys(schemas).sort()) {
  const D = pascal(name);
  if (emitted.has(D)) continue;
  const s = schemas[name];
  switch (kindOf(name)) {
    case 'enum': emitEnum(D, s); break;
    case 'union': emitUnion(D, s); break;
    case 'tuple': emitTuple(D, s); break;
    case 'class': emitClass(D, s); break;
    default: aliases.push(`${doc(s.description)}typedef ${D} = ${typeOf(s, D).t};\n`);
  }
}

const header = `// GENERATED by packages/api-spec/gen-dart.mjs from openapi.yaml. Do not edit.
// ignore_for_file: constant_identifier_names, prefer_null_aware_operators, unnecessary_cast, unused_element, use_null_aware_elements, non_constant_identifier_names
`;
mkdirSync(outDir, { recursive: true });
writeFileSync(resolve(outDir, 'models.g.dart'), `${header}
extension _Let<T> on T {
  R let<R>(R Function(T) f) => f(this);
}

${aliases.join('\n')}
${out.join('\n')}`);

// ---------------------------------------------------------------- client
const methods = [];
for (const [path, ops] of Object.entries(spec.paths)) {
  for (const [method, op] of Object.entries(ops)) {
    const params = op.parameters ?? [];
    const pathP = params.filter((p) => p.in === 'path');
    const queryP = params.filter((p) => p.in === 'query');
    const reauth = params.some((p) => p.in === 'header' && p.name === 'X-Reauth-Token');
    const okCode = Object.keys(op.responses).find((c) => c.startsWith('2'));
    const resSchema = op.responses[okCode]?.content?.['application/json']?.schema;
    const binary = Object.values(op.responses[okCode]?.content ?? {}).some((c) => c.schema?.format === 'binary');
    const res = binary
      ? { t: 'Uint8List', nullable: false, from: (e) => `Uint8List.fromList((${e} as List).cast<int>())` }
      : resSchema ? typeOf(resSchema, pascal(op.operationId) + 'Response') : null;
    const body = op.requestBody?.content;
    const multipart = body?.['multipart/form-data'];
    const json = body?.['application/json']?.schema;
    const bodyT = json ? typeOf(json, pascal(op.operationId) + 'Body') : null;

    const args = pathP.map((p) => `String ${ident(p.name)}`);
    const named = [];
    if (bodyT) named.push(`required ${bodyT.t} body`);
    else if (multipart) named.push('required MultipartFile file', 'String? text');
    else if (method !== 'get' && method !== 'delete') named.push('Map<String, dynamic>? body');
    for (const q of queryP) {
      const qt = q.schema?.$ref ? typeOf(q.schema, '') : { t: 'String', to: (e) => e };
      named.push(`${qt.t}? ${ident(q.name)}`);
    }
    if (reauth) named.push('required String reauthToken');
    named.push('CancelToken? cancelToken');
    const sig = [...args, `{${named.join(', ')}}`].join(', ');
    const url = "'" + path.replace(/^\/api/, '').replace(/\{(\w+)\}/g, (_, n) => `\${Uri.encodeComponent(${ident(n)})}`) + "'";
    const query = queryP.length
      ? `queryParameters: {${queryP
          .map((q) => {
            const qt = q.schema?.$ref ? typeOf(q.schema, '') : { to: (e) => e };
            const v = ident(q.name);
            return `if (${v} != null) ${JSON.stringify(q.name)}: ${qt.to(v)}`;
          })
          .join(', ')}},`
      : '';
    const data = bodyT
      ? `data: ${bodyT.to('body')},`
      : multipart
        ? "data: FormData.fromMap({'file': file, if (text != null) 'text': text}),"
        : method !== 'get' && method !== 'delete'
          ? 'data: body,'
          : '';
    const opts = `options: Options(method: '${method.toUpperCase()}'${reauth ? ", headers: {'X-Reauth-Token': reauthToken}" : ''}${binary ? ', responseType: ResponseType.bytes' : ''}),`;
    const ret = res ? `${res.t}${res.nullable ? '?' : ''}` : 'void';
    const resultLine = res
      ? `    return ${res.nullable ? `r.data == null ? null : ${res.from('r.data')}` : res.from('r.data')};`
      : '';
    methods.push(`${doc(op.summary + (reauth ? '\n\nNeeds a reauth token from [postAuthReauth].' : ''), '  ')}  Future<${ret}> ${op.operationId}(${sig}) async {
    ${res ? 'final r = ' : ''}await _dio.request<dynamic>(
      ${url},
      ${query}${data}${opts}
      cancelToken: cancelToken,
    );
${resultLine}
  }`);
  }
}
writeFileSync(
  resolve(outDir, 'api.g.dart'),
  `${header}import 'dart:typed_data';

import 'package:dio/dio.dart';

import 'models.g.dart';

/// Typed client for the NS Exchange API. Paths are relative to the dio baseUrl (…/api).
class NsApi {
  NsApi(this._dio);
  final Dio _dio;

${methods.join('\n\n')}
}
`,
);
console.log(`Dart client: ${emitted.size + aliases.length} types, ${methods.length} operations → apps/mobile/lib/api/generated`);
