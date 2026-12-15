// node cors.mjs
// 仅用于本机演示。两个端口分别模拟页面和接口，不读取账号或 Cookie。
import { createServer } from 'node:http';

const host = '127.0.0.1';
const listen = (server) => new Promise(resolve => {
  server.listen(0, host, () => resolve('http://' + host + ':' + server.address().port));
});
const requests = new Map();

// 只计数，不写数据库。每条路径对应一次独立的实验。
const api = createServer((req, res) => {
  if (!/^\/(form|blocked|no-header|ok)$/.test(req.url) ||
      !['OPTIONS', 'POST'].includes(req.method) || req.headers.origin !== pageOrigin) {
    res.writeHead(403).end();
    return;
  }
  const row = requests.get(req.url) ?? { methods: [], writes: 0 };
  requests.set(req.url, row);
  row.methods.push(req.method);
  console.log(req.method, req.url);
  if (req.method === 'OPTIONS') {
    if (req.url !== '/blocked') {
      res.setHeader('Access-Control-Allow-Origin', pageOrigin);
      res.setHeader('Access-Control-Allow-Methods', 'POST');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    res.setHeader('Access-Control-Max-Age', '0');
    res.writeHead(204).end();
    return;
  }
  req.resume();
  row.writes++;
  if (req.url === '/ok') res.setHeader('Access-Control-Allow-Origin', pageOrigin);
  res.writeHead(200, { 'Content-Type': 'text/plain' }).end('ok');
});
let pageOrigin = '';
const apiOrigin = await listen(api);
const page = createServer((req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.url === '/log') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(Object.fromEntries(requests)));
    return;
  }
  if (req.url !== '/') return res.writeHead(404).end();
  requests.clear();
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>跨源请求实验</title><style>
body{max-width:52rem;margin:9vh auto;padding:0 1rem;color:#22303a;font:16px/1.8 system-ui}
table{width:100%;border-collapse:collapse;text-align:left}td,th{padding:.6rem;border-bottom:1px solid #ccc}
th{background:#edf2f6}td:last-child{font-family:monospace}
</style><h1>浏览器报错时，服务器收到了什么？</h1>
<p>页面与接口分别运行在本机的两个端口。每次收到 POST，接口就把该行的模拟写入次数加一。刷新页面可重跑。</p>
<table><thead><tr><th>请求</th><th>服务端收到</th><th>写入次数</th><th>fetch</th></tr></thead><tbody></tbody></table>
<p id="status" role="status">正在发送请求…</p>
<script type="module">
for (const [path, label] of Object.entries({
  '/form':'表单，响应不允许读取',
  '/blocked':'JSON，预检未获许可',
  '/no-header':'JSON，仅预检获许可',
  '/ok':'JSON，两次均获许可',
})) {
  const body = path === '/form' ? new URLSearchParams({nickname:'A'}) : JSON.stringify({nickname:'A'});
  const headers = path === '/form' ? {} : {'Content-Type':'application/json'};
  let result;
  try {
    const res = await fetch('${apiOrigin}' + path, {method:'POST',body,headers,credentials:'omit'});
    result = String(res.status);
  } catch (err) { result = err.name; }
  const log = await (await fetch('/log')).json();
  const row = document.querySelector('tbody').insertRow();
  for (const field of [label,log[path]?.methods.join(' → ') ?? '无',log[path]?.writes ?? 0,result]) {
    row.insertCell().textContent = field;
  }
}
document.getElementById('status').textContent = '实验完成。前三次请求出现的跨域报错符合预期。';
</script></html>`);
});
pageOrigin = await listen(page);
console.log(pageOrigin);
