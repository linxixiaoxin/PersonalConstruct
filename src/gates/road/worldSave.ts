/** Heads and historical nodes never contain references to other mutable states.
 * A write goes to a new slot before the small, atomic index update. */
export type Slot = {
  id: string
  line: string
  label: string
  date: number
  parent?: string
  auto?: boolean
  witness?: number
}
type Entry = Slot & { key: string }
type Index = { current: string; lines: Entry[]; nodes: Entry[] }
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
const indexKey = 'gates.road.v1'
const newIndex = (): Index => ({ current: '', lines: [], nodes: [] })
export function uid() {
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
}

export class Chronicle<T> {
  index = newIndex()
  storage: Store | undefined
  error = ''
  private revision: string | null = null
  constructor(storage?: Store) {
    try {
      this.storage = storage ?? globalThis.localStorage
      if (!this.storage) return
      this.revision = this.storage.getItem(indexKey)
      if (this.revision) {
        const v: Index = JSON.parse(this.revision)
        if (
          !Array.isArray(v.nodes) ||
          !Array.isArray(v.lines) ||
          ![...v.lines, ...v.nodes].every(
            (e) =>
              typeof e.key === 'string' && e.key.startsWith(indexKey + '.') && typeof e.label === 'string',
          )
        )
          throw Error()
        this.index = v
      }
    } catch {
      this.error = '无法读取公路档案，原记录已保留。本次仅临时游玩。'
      this.storage = undefined
    }
  }
  read(entry: Entry | undefined) {
    try {
      if (entry && this.storage) {
        const raw = this.storage.getItem(entry.key)
        if (raw) return JSON.parse(raw) as T
      }
    } catch {}
    this.error = '该节点无法恢复。原记录已保留，可尝试其他节点。'
    return undefined
  }
  write(slot: Slot, state: T, node = false) {
    if (!this.storage) {
      this.error ||= '浏览器没有可用存储。本次仅临时游玩。'
      return false
    }
    const key = indexKey + '.' + uid()
    const next = { ...this.index }
    let old: Entry | undefined
    if (node) {
      next.nodes = [{ ...slot, key }, ...this.index.nodes]
    } else {
      next.current = slot.id
      old = next.lines.find((s) => s.id === slot.id)
      next.lines = [{ ...slot, key }, ...next.lines.filter((s) => s.id !== slot.id)]
    }
    try {
      if (this.storage.getItem(indexKey) !== this.revision) {
        this.error = '另一窗口已更新存档。为避免覆盖，请刷新后继续。'
        return false
      }
      this.storage.setItem(key, JSON.stringify(state))
      const revision = JSON.stringify(next)
      this.storage.setItem(indexKey, revision)
      this.revision = revision
    } catch {
      try {
        this.storage.removeItem(key)
      } catch {}
      this.error = '存档空间不足或写入失败。上次进度仍在，本次更改未保存。'
      return false
    }
    this.index = next
    this.error = ''
    if (old)
      try {
        this.storage.removeItem(old.key)
      } catch {}
    return true
  }
}
