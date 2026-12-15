import { updateUser } from './client.ts';

const requests = [
  updateUser({ id: '42', nickname: 'A' }),
  updateUser({ id: '42', nickname: 'A', avatar: '' }),
  updateUser({ id: '42', nickname: 'A', avatar: 'a.png' }),
];
console.log(JSON.stringify(requests, null, 2));
