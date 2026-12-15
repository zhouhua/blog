import type { operations } from './upload';

type Update = operations['updateUser'];
type ByType = Update['requestBody']['content'];
type JsonBody = ByType['application/json'];
type FormBody = Omit<ByType['multipart/form-data'], 'avatar'> & {
  avatar?: File;
};

export function updateRequest(
  origin: string,
  path: Update['parameters']['path'],
  input: { type: 'json'; data: JsonBody } | { type: 'form'; data: FormBody },
): Request {
  const url = new URL('/user/' + encodeURIComponent(path.id), origin);
  if (input.type === 'json') {
    return new Request(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input.data),
    });
  }
  const form = new FormData();
  form.set('nickname', input.data.nickname);
  if (input.data.avatar) form.set('avatar', input.data.avatar);
  return new Request(url, { method: 'PUT', body: form });
}
