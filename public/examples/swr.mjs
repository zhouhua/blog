// 用 Node.js 运行：node swr.mjs
// 单份缓存。示例使用虚拟时钟，不发送网络请求。
import assert from 'node:assert/strict'

function createCache(load, {
  initial, maxAge = 300_000, minInterval = 2_000,
  now = Date.now,
  wait = ms => new Promise(resolve => setTimeout(resolve, ms)),
} = {}) {
  let value = initial
  let updatedAt = -Infinity
  let pending

  function refresh() {
    if (pending) return pending

    const delay = Math.max(0, updatedAt + minInterval - now())
    pending = Promise.resolve()
      .then(() => delay > 0 ? wait(delay) : undefined)
      .then(() => load())
      .then(next => {
        value = next
        updatedAt = now()
        return value
      })
      .finally(() => { pending = undefined })

    return pending
  }

  function read({ force = false } = {}) {
    if (!pending && (force || now() - updatedAt >= maxAge)) {
      void refresh().catch(console.warn)
    }
    return value
  }

  return { read, refresh, peek: () => value }
}

// advance 只推进虚拟时间。每次推进前后让当前的 Promise 链跑完。
let time = 0
const timers = []
const wait = ms => new Promise(resolve => timers.push({ at: time + ms, resolve }))
const flush = () => new Promise(resolve => setImmediate(resolve))

async function advance(target) {
  assert.ok(target >= time)
  await flush()
  while (timers.length && timers[0].at <= target) {
    const timer = timers.shift()
    time = timer.at
    timer.resolve()
    await flush()
  }
  time = target
}

let remote = 'outline'
let offline = false
const sent = []
async function load() {
  const response = remote
  sent.push(time)
  if (sent.length > 1) await wait(300)
  if (offline) throw new Error('offline')
  return response
}

const cache = createCache(load, { initial: 'default', now: () => time, wait })
assert.equal(cache.read(), 'default')
await cache.refresh()
assert.equal(cache.peek(), 'outline')

await advance(500)
remote = 'solid'
await advance(1000)
assert.equal(cache.read(), 'outline')
assert.deepEqual(sent, [0])

const style = cache.read({ force: true })
const updating = cache.refresh()
assert.equal(style, 'outline')
await advance(1500)
assert.equal(cache.refresh(), updating)
await advance(1999)
assert.deepEqual(sent, [0])
await advance(2000)
assert.deepEqual(sent, [0, 2000])
await advance(2100)
assert.equal(cache.refresh(), updating)
assert.equal(cache.peek(), 'outline')
await advance(2300)
assert.equal(await updating, 'solid')
assert.equal(style, 'outline')
assert.equal(cache.peek(), 'solid')
console.log('刷新成功', { time, sent: [...sent], style, cached: cache.peek() })

// 没有新的读取，就不会自行轮询。超过五分钟后一次普通读取才发起刷新。
await advance(302301)
assert.deepEqual(sent, [0, 2000])
assert.equal(cache.read(), 'solid')
await advance(302601)
assert.equal(sent.length, 3)

// 显式刷新失败时保留旧值，随后可以重试。
offline = true
await advance(305000)
const failed = assert.rejects(cache.refresh(), /offline/)
await advance(305300)
await failed
assert.equal(cache.peek(), 'solid')
offline = false
remote = 'outline'
const retry = cache.refresh()
await advance(305600)
assert.equal(await retry, 'outline')
assert.deepEqual(sent, [0, 2000, 302301, 305000, 305300])
console.log('过期读取、请求合并、失败保留与重试均通过')
