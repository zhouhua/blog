// 仅演示 profile.thrift 里的单个 PUT 方法、一路径参数、字符串字段。
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';

const idl = JSON.parse(readFileSync('profile.json', 'utf8'));
const method = idl.services[0].functions[0];
const request = idl.structs.find(s => s.name === method.arguments[0].type.class);
const route = method.annotations['api.put'];
const path = request.fields.filter(f => f.annotations?.['api.path']);
const body = request.fields.filter(f => f.annotations?.['api.body']);
assert.equal(path.length, 1);
assert.equal(path.length + body.length, request.fields.length);
assert.equal(path[0].required, 'required');
const suffix = '/:' + path[0].annotations['api.path'];
assert.ok(route.endsWith(suffix) && route.indexOf(':') === route.length - suffix.length + 1);

function emitType(struct) {
  const fields = struct.fields.map(f => {
    assert.equal(f.typeId, 'string');
    assert.ok(['optional', 'required'].includes(f.required));
    const mark = f.required === 'optional' ? '?' : '';
    return '  ' + f.name + mark + ': string;';
  });
  return ['export interface ' + struct.name + ' {', ...fields, '}'].join('\n');
}

const lines = [
  '// Generated from profile.thrift. Do not edit.',
  ...idl.structs.map(emitType),
  '',
  'export function ' + method.name + '(input: ' + request.name + ') {',
  '  return {',
  '    method: "PUT",',
  '    path: ' + JSON.stringify(route.slice(0, -suffix.length) + '/') +
    ' + encodeURIComponent(input.' + path[0].name + '),',
  '    body: {',
  ...body.map(f => '      ' + JSON.stringify(f.annotations['api.body']) + ': input.' + f.name + ','),
  '    },',
  '  };',
  '}',
  '',
];
writeFileSync('client.ts', lines.join('\n'));
