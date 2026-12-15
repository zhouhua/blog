// 演示用。仅处理本文中的媒体范围和 q 参数，省略带引号的媒体参数等语法。
export function select(accept = '*/*') {
  const ranges = new Map()
  for (const part of accept.toLowerCase().split(',')) {
    const [type, ...params] = part.split(';').map(s => s.trim())
    const param = params.find(s => s.startsWith('q='))
    const q = param === undefined ? 1 : Number(param.slice(2))
    if (q >= 0 && q <= 1) ranges.set(type, q)
  }

  function quality(type) {
    return ranges.get(type) ?? ranges.get('text/*') ?? ranges.get('*/*') ?? 0
  }

  const html = quality('text/html')
  const md = quality('text/markdown')
  if (html === 0 && md === 0) return 406
  if (md > html || (md === html && ranges.has('text/markdown'))) {
    return 'text/markdown'
  }
  return 'text/html'
}
