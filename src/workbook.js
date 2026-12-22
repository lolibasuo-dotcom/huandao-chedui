import reference from '../config/reference.json' with {type:'json'}

// Both templates are local files. Read only the named input sheets and
// ignore formula caches, links and the calculated overview.
const decode = bytes => new TextDecoder().decode(bytes)
const nodes = (xml, name) => [...xml.getElementsByTagNameNS('*', name)]
function fail(message) { throw new Error(message) }

// The central directory also gives the sizes of entries with data descriptors.
async function openArchive(file) {
  const limit = 8 * 1024 * 1024
  if (file.size > limit) fail('请使用小于 8 MB 的配置表')
  const bytes = new Uint8Array(await file.arrayBuffer())
  const data = new DataView(bytes.buffer)
  const u16 = pos => data.getUint16(pos, true)
  const u32 = pos => data.getUint32(pos, true)
  const invalid = () => fail('请使用未加密且完整的 .xlsx 配置表')
  let end = bytes.length - 22
  while (end >= 0 && end >= bytes.length - 65557 &&
    (u32(end) !== 0x06054b50 || end + 22 + u16(end + 20) !== bytes.length)) end--
  if (end < 0 || end < bytes.length - 65557 || u16(end+4) || u16(end+6)) invalid()
  const entries = new Map()
  let pos = u32(end+16)
  for (let n = u16(end+10); n > 0; n--) {
    if (pos + 46 > end || u32(pos) !== 0x02014b50) invalid()
    const next = pos + 46 + u16(pos+28)
    const name = decode(bytes.subarray(pos+46, next))
    entries.set(name, pos)
    pos = next + u16(pos+30) + u16(pos+32)
  }
  return async function xml(name, optional = false) {
    const p = entries.get(name)
    if (p === undefined) {
      if (optional) return null
      invalid()
    }
    const local = u32(p+42), size = u32(p+24), method = u16(p+10)
    if (local + 30 > end || u32(local) !== 0x04034b50 || u16(p+8) & 1 || size > limit) invalid()
    const start = local + 30 + u16(local+26) + u16(local+28)
    const stop = start + u32(p+20)
    if (stop > end) invalid()
    let content = bytes.subarray(start, stop)
    if (method === 8) {
      if (typeof DecompressionStream === 'undefined') fail('请用新版 Chrome 或 Edge 导入表格')
      // Bound expanded size too, even when the ZIP header understates it.
      try {
        const reader = new Blob([content]).stream()
          .pipeThrough(new DecompressionStream('deflate-raw')).getReader()
        content = new Uint8Array(size)
        let at = 0
        while (true) {
          const {done, value} = await reader.read()
          if (done) break
          if (at + value.length > size) { await reader.cancel(); invalid() }
          content.set(value, at)
          at += value.length
        }
        if (at !== size) invalid()
      } catch { fail('表格解压失败，请用新版浏览器打开完整的 .xlsx 文件') }
    } else if (method || size !== content.length) invalid()
    const source = decode(content)
    if (/<!DOCTYPE/i.test(source)) invalid()
    const doc = new DOMParser().parseFromString(source, 'application/xml')
    if (nodes(doc,'parsererror').length) invalid()
    return doc
  }
}

async function worksheets(file) {
  const xml = await openArchive(file)
  const book = await xml('xl/workbook.xml')
  const links = await xml('xl/_rels/workbook.xml.rels')
  const targets = new Map()
  for (const rel of nodes(links, 'Relationship')) {
    if (rel.getAttribute('TargetMode') === 'External') continue
    const target = rel.getAttribute('Target') || ''
    targets.set(rel.getAttribute('Id'), target.startsWith('/') ? target.slice(1) : 'xl/' + target)
  }
  const shared = await xml('xl/sharedStrings.xml', true)
  const richText = el => nodes(el, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('')
  const strings = shared ? nodes(shared, 'si').map(richText) : []
  return async function sheet(name, optional = false) {
    const el = nodes(book, 'sheet').find(s => s.getAttribute('name') === name)
    if (!el && optional) return null
    const id = el && [...el.attributes].find(a => a.localName === 'id')?.value
    if (!id || !targets.has(id)) fail('缺少工作表「' + name + '」')
    const cells = new Map(nodes(await xml(targets.get(id)), 'c').map(c => [c.getAttribute('r'), c]))
    return address => {
      const cell = cells.get(address)
      if (!cell) return ''
      const kind = cell.getAttribute('t')
      if (nodes(cell,'f').length || kind === 'e') fail(name + ' ' + address + ' 请填写原始值')
      const v = nodes(cell,'v')[0]?.textContent ?? ''
      return (kind === 's' ? strings[Number(v)] ?? '' : kind === 'inlineStr' ? richText(cell) : v).trim()
    }
  }
}

export async function readWorkbook(file, defaults) {
  const sheet = await worksheets(file)
  const settings = await sheet('关卡机关', true)
  const cfg = structuredClone(settings ? defaults : reference)
  const get = await sheet('参数')
  const rows = {rules:8, economy:21, tools:31}
  for (const [group,start] of Object.entries(rows)) {
    const remaining = new Set(Object.keys(cfg[group]))
    const end = start + remaining.size
    for (let i = start; i < end; i++) {
      const field = get('B'+i)
      const key = field.slice(group.length+1)
      if (!field.startsWith(group+'.') || !remaining.delete(key)) fail('参数 B'+i+' 字段与模板不符')
      const raw = get('D'+i), number = Number(raw)
      if (!raw || !Number.isFinite(number) || number < 0 ||
          (group !== 'rules' && !Number.isSafeInteger(number))) fail('参数 D'+i+' 的数值不正确')
      cfg[group][key] = number
    }
  }
  const palette = await sheet('配色')
  for (const [i,key] of Object.keys(cfg.colors).entries()) {
    const row = i+8, hex = palette('D'+row)
    if (palette('B'+row) !== key) fail('请保留配色 B'+row+' 的原始编码')
    if (!/^#[\da-f]{6}$/i.test(hex)) fail('配色 D'+row+' 应为六位色值，例如 #93df25')
    cfg.colors[key][1] = hex
  }

  // Read the dropdown values themselves. The generated code columns may have
  // stale caches after editing with another spreadsheet application.
  function car(read, address, name, optional = false) {
    const label = read(address)
    if (!label && optional) return ''
    const code = label[0], color = code && cfg.colors[code.toUpperCase()]
    const expected = color && code + ' ' + color[0] + (code === code.toLowerCase() ? '？' : '')
    if (!color || (label !== expected && label !== code)) {
      fail(name + ' ' + address + ' 请从下拉框选择车辆')
    }
    return code
  }
  if (settings) {
    for (const level of cfg.levels) {
      const row = level.id + 7, name = '第' + level.id + '关'
      const grid = await sheet(name)
      if (settings('B'+row) !== String(level.id) || grid('B3') !== name) fail('请保留「'+name+'」的关卡编号和表名')
      level.name = settings('C'+row)
      if (!level.name) fail('关卡机关 C'+row+' 请填写关卡名')
      const scene = settings('D'+row)
      if (scene !== '晴日公园' && scene !== '海港黄昏') fail('关卡机关 D'+row+' 请选择场景')
      level.scene = scene === '晴日公园' ? 'park' : 'harbor'
      const number = (col, min, max) => {
        const raw = settings(col+row), n = Number(raw)
        if (!raw || !Number.isInteger(n) || n < min || n > max)
          fail('关卡机关 '+col+row+' 请填 '+min+' 至 '+max+' 的整数')
        return n
      }
      // An empty capacity inherits the global limit. Keep an omitted device
      // array absent when all devices remain off, matching the original JSON.
      if (settings('E'+row)) level.ringLimit = number('E',1,12)
      else delete level.ringLimit
      const column = (col, start, size) => Array.from({length:size}, (_,i) =>
        car(grid, col+(start+i), name, true)).join('')
      level.board = Array.from('CDEFG', col => {
        const cars = column(col,8,5)
        if (!cars) fail(name+' '+col+' 列至少要有一辆初始车')
        return cars
      })
      level.lifts = Array.from('CDEFG', col =>
        [14,20,26,32,38].map(start => column(col,start,5)).filter(Boolean))
      level.queues = Array.from('JKL', col => column(col,8,40))
      const total = [...level.board,...level.lifts.flat(),...level.queues].join('').length
      const gates = Array.from('FGHIJ', col => number(col,0,Math.floor(total/5)-1))
      const signals = Array.from('KLM', col => number(col,0,2))
      if (level.gates || gates.some(Boolean)) level.gates = gates
      if (level.signals || signals.some(Boolean)) level.signals = signals
    }
    return cfg
  }

  // The recording template uses fixed horizontal rows and contains only 6/7.
  const slots = await sheet('车位与升降台')
  const queues = await sheet('发车队列')
  function rowOfCars(row, size) {
    return Array.from('CDEFG'.slice(0,size), col => car(slots, col+row, '车位与升降台')).join('')
  }
  let liftRow = 26
  for (const [i,level] of cfg.levels.entries()) {
    level.board = level.board.map((str,k) => rowOfCars((i ? 17 : 8) + k, str.length))
    level.lifts = level.lifts.map(stack => stack.map(str => rowOfCars(liftRow++, str.length)))
    level.queues = level.queues.map((str,k) => {
      const col = 'CDEFGH'[i*3+k]
      return Array.from(str, (_,j) => car(queues, col+(8+j), '发车队列')).join('')
    })
  }
  return cfg
}
