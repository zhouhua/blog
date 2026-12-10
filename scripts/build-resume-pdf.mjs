import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import process from 'node:process';
import { setTimeout as delay } from 'node:timers/promises';

class Cdp {
  constructor(socket) {
    this.socket = socket;
    this.nextId = 0;
    this.pending = new Map();
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      const waiter = this.pending.get(message.id);
      if (!waiter)
        return;
      this.pending.delete(message.id);
      if (message.error)
        waiter.reject(new Error(message.error.message));
      else
        waiter.resolve(message.result);
    });
  }

  send(method, params = {}, sessionId) {
    const id = ++this.nextId;
    const payload = { id, method, params };
    if (sessionId)
      payload.sessionId = sessionId;
    this.socket.send(JSON.stringify(payload));
    return new Promise((resolveSend, rejectSend) => {
      this.pending.set(id, { reject: rejectSend, resolve: resolveSend });
    });
  }
}

const chromeCandidates = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);

const chromePath = chromeCandidates.find(path => existsSync(path));
if (!chromePath) {
  console.error('找不到 Chrome。设置 CHROME_PATH 后再运行。');
  process.exit(1);
}

const resumeUrl = await resolveResumeUrl();
const outputPath = resolve('public/resume.pdf');
const userDataDir = await mkdtemp(resolve(tmpdir(), 'resume-pdf-'));
const port = 9334;

const chrome = spawn(chromePath, [
  '--headless=new',
  '--disable-gpu',
  '--no-first-run',
  '--no-default-browser-check',
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${userDataDir}`,
  'about:blank',
], { stdio: 'ignore' });

try {
  const version = await waitForDebugger(port);
  const socket = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise((resolveOpen, rejectOpen) => {
    socket.addEventListener('open', resolveOpen, { once: true });
    socket.addEventListener('error', rejectOpen, { once: true });
  });

  const cdp = new Cdp(socket);
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { flatten: true, targetId });
  await cdp.send('Page.enable', {}, sessionId);
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    deviceScaleFactor: 1,
    height: 1123,
    mobile: false,
    width: 794,
  }, sessionId);
  await cdp.send('Emulation.setEmulatedMedia', { media: 'print' }, sessionId);

  const loaded = waitForLoad(socket, sessionId);
  await cdp.send('Page.navigate', { url: resumeUrl }, sessionId);
  await loaded;
  const titled = await cdp.send('Runtime.evaluate', {
    awaitPromise: true,
    expression: `(async () => {
      await document.fonts.ready;
      const marks = [...document.querySelectorAll('.resume-pdf-page .resume-side-summary mark')];
      await new Promise((resolve, reject) => {
        const deadline = Date.now() + 5000;
        function checkHighlights() {
          const ready = marks.length > 0 && marks.every((mark) => {
            const svg = mark.previousElementSibling;
            const paths = svg instanceof SVGElement ? [...svg.querySelectorAll('path')] : [];
            return mark.dataset.roughAnnotated === '1'
              && svg instanceof SVGElement
              && svg.classList.contains('rough-annotation')
              && paths.length > 0
              && paths.every(path => path.dataset.fixed === '1');
          });
          if (ready) {
            requestAnimationFrame(() => requestAnimationFrame(resolve));
            return;
          }
          if (Date.now() >= deadline) {
            reject(new Error('简历高亮初始化超时'));
            return;
          }
          requestAnimationFrame(checkHighlights);
        }
        checkHighlights();
      });
      return document.title;
    })()`,
    returnByValue: true,
  }, sessionId);
  if (titled.exceptionDetails)
    throw new Error(titled.exceptionDetails.text ?? '设置 PDF 标题失败');

  const { data } = await cdp.send('Page.printToPDF', {
    displayHeaderFooter: false,
    marginBottom: 0,
    marginLeft: 0,
    marginRight: 0,
    marginTop: 0,
    paperHeight: 11.69,
    paperWidth: 8.27,
    printBackground: true,
  }, sessionId);

  await writeFile(outputPath, Buffer.from(data, 'base64'));
  process.stdout.write(`已写入 ${outputPath}\n`);
  socket.close();
}
finally {
  chrome.kill();
  await delay(300);
  await rm(userDataDir, { force: true, recursive: true }).catch(() => {});
}

async function resolveResumeUrl() {
  if (process.env.RESUME_URL)
    return process.env.RESUME_URL;

  for (const port of [4321, 4322, 4323]) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/resume/pdf`);
      if (response.ok)
        return `http://127.0.0.1:${port}/resume/pdf`;
    }
    catch {}
  }

  throw new Error('简历页没有在本地跑起来。先执行 pnpm dev，或设置 RESUME_URL。');
}

async function waitForDebugger(debugPort) {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`http://127.0.0.1:${debugPort}/json/version`);
      if (response.ok)
        return await response.json();
    }
    catch {}
    await delay(200);
  }
  throw new Error('Chrome 调试端口没有起来');
}

function waitForLoad(socket, sessionId) {
  return new Promise((resolveLoad, rejectLoad) => {
    const timer = setTimeout(() => rejectLoad(new Error('简历页加载超时')), 20000);
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      if (message.method === 'Page.loadEventFired' && message.sessionId === sessionId) {
        clearTimeout(timer);
        resolveLoad();
      }
    });
  });
}
