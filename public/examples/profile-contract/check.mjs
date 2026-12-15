import assert from 'node:assert/strict';
import { updateRequest } from './client.ts';

const origin = 'https://example.invalid';
const path = { id: '42' };
const old = updateRequest(origin, path, { type: 'json', data: { nickname: 'A' } });
assert.equal(old.method, 'PUT');
assert.equal(old.url, origin + '/user/42');
assert.equal(old.headers.get('content-type'), 'application/json');
assert.deepEqual(await old.json(), { nickname: 'A' });

const avatar = new File(['demo'], 'avatar.png', { type: 'image/png' });
const next = updateRequest(origin, path, { type: 'form', data: { nickname: 'A', avatar } });
assert.equal(next.url, old.url);
assert.equal(next.method, old.method);
assert.match(next.headers.get('content-type'), /^multipart\/form-data; boundary=/);
const data = await next.formData();
assert.equal(data.get('nickname'), 'A');
assert.equal(data.get('avatar').name, 'avatar.png');
assert.equal(await data.get('avatar').text(), 'demo');
console.log('OK: JSON and multipart requests');
