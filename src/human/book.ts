import { stories } from './stories.ts'
import { play, wishes, type Run } from './sim.ts'
export type Save = Run & { id: string; updated: number; parent?: string }
export const prefix = 'human.theatre.v1:'
export function readBook() {
  const entries: Save[] = []
  let warning = ''
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (!key?.startsWith(prefix)) continue
      try {
        const r: Save = JSON.parse(localStorage.getItem(key)!)
        if (
          !r.id ||
          key !== prefix + r.id ||
          !Object.hasOwn(stories, r.world) ||
          !Number.isInteger(r.role) ||
          r.role < -2 ||
          r.role >= stories[r.world].cast.length ||
          !wishes[r.wish] ||
          !r.turns.length ||
          r.turns.length > stories[r.world].chapters.length ||
          r.turns.some(
            (t, j) =>
              !Array.isArray(t.actions) ||
              t.actions.length > 2 ||
              (t.wish !== undefined && !wishes[t.wish]) ||
              (t.seat !== undefined &&
                (!Number.isInteger(t.seat) || t.seat < -1 || t.seat >= stories[r.world].cast.length)) ||
              (t.pick === undefined && (t.closed || t.actions.length > 0)) ||
              (!t.closed && j < r.turns.length - 1),
          )
        )
          throw Error()
        play(r)
        entries.push(r)
      } catch {
        warning = '有一份记录无法读取，已原样保留。'
      }
    }
  } catch {
    warning = '浏览器无法读取存档，本次进度可能丢失。'
  }
  return { entries: entries.sort((a, b) => b.updated - a.updated), warning }
}
export function entry(run: Run, parent?: string): Save {
  return {
    ...run,
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
    updated: Date.now(),
    parent,
  }
}
export function route() {
  return new URLSearchParams(location.hash.slice(1)).get('life') || 'home'
}
export const label = (r: Run) =>
  r.role === -2 ? '旁观者' : r.role === -1 ? '我自己' : stories[r.world].cast[r.role].name
