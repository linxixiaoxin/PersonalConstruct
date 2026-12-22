import { Journey } from './world'
import { cards, order, step, location } from './sim'
import { type Road, type Point, type Action, type Card, type Input, note, actor, dist } from './types'
import { parseAction, request, simple } from './commands'
import { noise } from './sound'

export type Panel = 'map' | 'people' | 'book' | 'guide' | 'commands' | 'deck' | ''
export type View = {
  render(s: Road): void
  project(p: Point): Point & { visible: boolean }
  ground(x: number, y: number): Point | null
  dispose(): void
}
const empty = (): Input => ({ x: 0, y: 0, fire: false, brake: false, aim: null })
export const pad = (value: number) => String(Math.floor(value)).padStart(2, '0')
export const clock = (n: number) => pad(Math.max(0, n) / 60) + ':' + pad(Math.max(0, n) % 60)
export class Session {
  j = new Journey()
  panel: Panel = this.j.inHub ? 'map' : ''
  view?: View
  ready = !this.j.inHub && this.j.road.time === 0 && !this.j.road.paused
  keys = new Set<string>()
  pointer = empty()
  invalid = () => {}
  flash = ''
  until = 0
  busy = false
  draft = ''
  preview: Action[] = []
  comment = ''
  pending?: AbortController
  audio?: ReturnType<typeof noise>
  muted = true
  fallback = false
  aiming = false
  account = ''
  model = ''
  lastLine = ''
  messageUntil = 0
  get s() {
    return this.j.road
  }
  get frozen() {
    return !!this.panel || this.ready || this.s.paused || this.j.inHub
  }
  get menu(): Card[] {
    return [
      ...cards(this.s),
      ...this.j.actions
        .filter((a) => a.group === 'field')
        .map((a) => ({ id: a.id, label: a.label, hint: a.hint, disabled: a.blocked, risky: true })),
    ]
  }
  toast(msg: string) {
    this.flash = msg
    this.until = performance.now() + 3200
    this.invalid()
  }
  savePoint() {
    this.toast(this.j.checkpoint() ? '已记录此刻 · 可从这里开辟分支' : this.j.error)
  }
  stop() {
    this.keys.clear()
    this.pointer = empty()
    this.aiming = false
  }
  abort() {
    this.pending?.abort()
    this.pending = undefined
    this.busy = false
    this.preview = []
    this.comment = ''
  }
  open(panel: Panel) {
    this.abort()
    this.stop()
    this.panel = panel || (this.j.inHub ? 'map' : '')
    this.invalid()
  }
  change(run: () => boolean, next: Panel = '', message = '') {
    this.abort()
    const before = this.s
    if (!run()) {
      this.toast(this.j.error || '暂时无法执行')
      return
    }
    this.ready = false
    this.open(next)
    if (before !== this.s) this.lastLine = ''
    if (message) this.toast(message)
  }
  start() {
    if (this.j.inHub) {
      this.open('map')
      return
    }
    this.open('')
    this.ready = false
    this.s.paused = false
    this.invalid()
  }
  toggle() {
    if (this.frozen) {
      this.start()
      return
    }
    this.stop()
    this.s.paused = true
    this.j.save()
    this.invalid()
  }
  sound() {
    this.audio ??= noise()
    this.muted = !this.muted
    this.audio.enable(!this.muted)
    this.invalid()
  }
  action(a: Action) {
    const s = this.s
    if (this.j.inHub) return
    const card = this.menu.find((c) => c.id === a.id)
    if (card?.disabled && !s.paused) {
      this.toast(card.disabled)
      return
    }
    const cmd = { ...a, label: a.label || card?.label || a.id }
    if (this.ready) this.start()
    if (cmd.id.startsWith('world:')) {
      if (s.paused) s.queue.push(cmd)
      else if (!this.j.act(cmd.id)) this.toast(this.j.error)
    } else order(s, cmd)
    this.invalid()
  }
  choose(c: Card) {
    if (c.disabled && !this.s.paused) {
      this.toast(c.disabled)
      return
    }
    if (c.risky || c.id.startsWith('world:') || c.id === 'burst') {
      this.open('commands')
      this.preview = [{ id: c.id, label: c.label }]
      this.comment = c.hint
    } else {
      this.open('')
      this.action({ id: c.id, label: c.label })
    }
    this.invalid()
  }
  async command(ai = false) {
    const words = this.draft.trim(),
      s = this.s,
      menu = this.menu
    if (!words) return
    this.abort()
    if (!ai) {
      const plan = parseAction(words, s, menu)
      if (!plan) this.comment = '没有找到对应动作。试试「走到维修间，然后包扎」，也可以从下方选取动作。'
      else if (simple(plan, menu)) {
        this.draft = ''
        this.open('')
        this.action(plan[0])
      } else this.preview = plan
      this.invalid()
      return
    }
    const owner = (this.pending = new AbortController())
    this.busy = true
    this.invalid()
    try {
      const choices = menu.filter((c) => !c.disabled).map(({ id, label, hint }) => ({ id, label, hint }))
      const result = await request<{ steps: string[]; idea: string; speech: string }>(
        'road',
        {
          account: this.account,
          model: this.model,
          text: words,
          scene: this.j.sites[s.site].name + (s.driving ? ' · 驾驶中' : ' · 徒步'),
          choices,
        },
        owner.signal,
      )
      if (this.pending !== owner || s !== this.s || this.draft.trim() !== words) return
      if (
        !Array.isArray(result.steps) ||
        result.steps.length > 6 ||
        !result.steps.every((id) => choices.some((c) => c.id === id))
      )
        throw Error()
      this.preview = result.steps.map((id) => ({
        id,
        label: choices.find((c) => c.id === id)?.label,
        speech: id === 'talk' ? result.speech : undefined,
      }))
      this.comment =
        [
          result.idea,
          result.steps.includes('talk') && result.speech ? '可能的回应「' + result.speech + '」' : '',
        ]
          .filter(Boolean)
          .join(' · ') || '未找到可执行的行动。'
    } catch {
      if (this.pending === owner) this.comment = 'AI 未返回可用计划。原指令已保留，可用本地解析或手动编排。'
    } finally {
      if (this.pending === owner) {
        this.busy = false
        this.pending = undefined
        this.invalid()
      }
    }
  }
  accept() {
    const list = this.preview.slice()
    if (!list.length) return
    this.draft = ''
    const was = this.s.paused
    this.ready = false
    this.open('')
    this.s.paused = true
    for (const a of list) this.action(a)
    this.s.paused = was
    this.invalid()
  }
  go(point: Point, label = '移动') {
    if (!this.s.driving && !this.panel) this.action({ id: 'move', point: { x: point.x, y: point.y }, label })
  }
  get nearby() {
    const s=this.s
    if(s.driving || this.j.inHub) return
    const local = this.menu.filter(c=>!c.disabled && !c.risky &&
      (c.id.startsWith('found') || ['tires','armor','loot','talk','scan','pump','radio','refuel','service'].includes(c.id)))
      .map(c=>({c,d:dist(s.hero,location(s,c.id)??{x:Infinity,y:Infinity})})).filter(a=>a.d<6)
    return local.sort((a,b)=>a.d-b.d)[0]?.c
  }
  keysDown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return
    const k = e.code
    if (k === 'Escape') {
      if (this.panel) this.open('')
      else this.toggle()
      return
    }
    if (
      this.panel ||
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement ||
      e.target instanceof HTMLSelectElement
    )
      return
    const buttons: Record<string, () => void> = {
      Space: () => this.toggle(),
      KeyM: () => this.open('map'),
      KeyP: () => this.open('people'),
      KeyB: () => this.open('book'),
      KeyF: () => this.open('deck'),
      KeyH: () => this.open('guide'),
      Enter: () => this.open('commands'),
      KeyK: () => this.savePoint(),
      KeyE: () => this.action({ id: 'ride' }),
      KeyR: () => this.action({ id: 'cruise' }),
      KeyC: () => {
        const c=this.nearby
        if (c) this.choose(c)
        else this.toast(this.s.driving?'按 E 下车再探索':'靠近物资、设施或同伴再互动')
      },
      KeyQ: () => this.action({ id: 'skill' }),
      ShiftLeft: () => this.action({ id: 'dodge' }),
      ShiftRight: () => this.action({ id: 'dodge' }),
      Digit1: () => (this.s.speed = 1),
      Digit2: () => (this.s.speed = 2),
      Digit3: () => (this.s.speed = 4),
    }
    if (buttons[k]) {
      if (!e.repeat) {
        buttons[k]()
        this.invalid()
      }
      e.preventDefault()
    } else if (
      [
        'KeyW',
        'KeyA',
        'KeyS',
        'KeyD',
        'ArrowUp',
        'ArrowRight',
        'ArrowDown',
        'ArrowLeft',
        'KeyJ',
        'KeyX',
      ].includes(k)
    ) {
      e.preventDefault()
      if (this.ready) this.start()
      if (this.s.paused) {
        if (k === 'KeyJ' && !e.repeat) this.action({ id: 'fire' })
        return
      }
      this.keys.add(k)
    }
  }
  keysUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code)
  }
  tick(dt: number) {
    const s = this.s
    const held = (key: string, key2 = '') => +(this.keys.has(key) || this.keys.has(key2))
    const input = {
      ...this.pointer,
      aim: held('KeyJ') ? null : this.pointer.aim,
      x: this.pointer.x || held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft'),
      y: this.pointer.y || held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown'),
      fire: this.pointer.fire || !!held('KeyJ'),
      brake: this.pointer.brake || !!held('KeyX'),
    }
    if (!this.frozen) {
      const delta = dt * s.speed * (s.slow > 0 ? 0.25 : 1)
      const start = s.time
      const before = s.cleared
      step(s, input, delta)
      this.j.tick(Math.max(0, s.time - start))
      if (!before && s.cleared) this.toast('任务达成 · ' + this.j.sites[s.site].name + '　可自由行动')
      if (this.j.inHub) this.open('map')
      if (s.paused) this.stop()
    }
    this.audio?.update(this.frozen, s)
    const line = s.log.at(-1) || ''
    if (line !== this.lastLine) {
      this.lastLine = line
      this.messageUntil = performance.now() + 5200
    }
  }
}
