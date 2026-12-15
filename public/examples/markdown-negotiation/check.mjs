import assert from 'node:assert/strict'
import { select } from './select.mjs'

// 第三列是改稿时在本地 Astro 站点观测到的值，后续站点实现可能变化。
const cases = [
  ['*/*', 'text/html'],
  ['text/html', 'text/html'],
  ['text/markdown', 'text/markdown'],
  ['text/html, text/markdown', 'text/markdown'],
  ['text/markdown;q=0.5, text/html', 'text/html'],
  ['application/json', 406],
  ['text/html;q=0, text/markdown;q=0', 406],
  ['text/html;q=0, */*;q=1', 'text/markdown', 'text/html'],
  ['text/*;q=0.9, text/markdown;q=0.1', 'text/html', 'text/markdown'],
]

const url = process.argv[2]
const rows = []
for (const [accept, expected, original = expected] of cases) {
  const example = select(accept)
  assert.equal(example, expected, accept)
  const row = { accept, example, original }
  if (url) {
    const res = await fetch(url, { headers: { accept }, signal: AbortSignal.timeout(15000) })
    row.actual = res.status === 200 ? res.headers.get('content-type')?.split(';')[0] : res.status
    row.vary = res.headers.get('vary')
    row.link = res.headers.has('link')
    await res.body?.cancel()
  }
  rows.push(row)
}
console.table(rows)
if (url) {
  const count = rows.filter(r => r.example !== r.actual).length
  console.log('与示例选择结果不同的请求数', count)
}
