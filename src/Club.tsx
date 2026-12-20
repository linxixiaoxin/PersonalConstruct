import { useState, useEffect, useRef } from 'react'
import { Users, Link2, Send, Trash2, MessageCircle, CornerDownRight, LockKeyhole } from 'lucide-react'
import {
  read,
  save,
  request,
  type Room,
  type Entry,
  type Position,
  events,
  locate,
  scenes,
  night,
  type Scene,
  type EventRow,
} from './model'
export type Club = ReturnType<typeof useClub>
export function useClub(pos: Position, send: (v: Position) => void, toast: (s: string) => void) {
  const [name, setName] = useState(read('alias', ''))
  const [room, setRoom] = useState<Room | null>(null)
  const [follow, setFollow] = useState(false),
    [offline, setOffline] = useState(false)
  const [code, setCode] = useState(
    new URLSearchParams(location.hash.slice(1)).get('room') || read('lastCode', ''),
  )
  const last = useRef(-1),
    active = useRef(''),
    queue = useRef(Promise.resolve()),
    cb = useRef(send)
  cb.current = send
  const attach = (r: Room) => {
    active.current = r.code
    setRoom(r)
    setCode(r.code)
    setFollow(false)
    setOffline(false)
    save('alias', name)
    save('lastCode', r.code)
    last.current = -1
  }
  async function enter(create: boolean) {
    const c = code.trim().split('room=').pop()!.split('&')[0].trim()
    if (!name.trim()) throw Error('请先填写你在房间里的名字')
    const r = await request(create ? 'create' : 'read', c, name, { pos })
    attach(r)
  }
  async function exit(close = false) {
    if (!room) return
    if (close) await request('close', room.code, name)
    else request('leave', room.code, name).catch(() => {})
    active.current = ''
    setFollow(false)
    setRoom(null)
    setOffline(false)
  }
  async function comment(op: string, extra: object) {
    if (!room) return
    const value = await request(op, room.code, name, extra)
    if (active.current === value.code) setRoom(value)
  }
  useEffect(() => {
    if (!room) return
    let ok = true,
      busy = false
    const check = async () => {
      if (busy) return
      busy = true
      try {
        const snap = await request('read', room.code, name)
        if (!ok || snap.code !== active.current) return
        setRoom(snap)
        setOffline(false)
        if (follow && !snap.owner && snap.active && snap.rev !== last.current) {
          last.current = snap.rev
          cb.current(snap.pos)
        }
      } catch (e) {
        if (!ok) return
        if ((e as Error).message.includes('关闭')) {
          active.current = ''
          setRoom(null)
          setFollow(false)
          toast('主持人已关闭读书会')
        } else setOffline(true)
      } finally {
        busy = false
      }
    }
    const timer = setInterval(check, follow ? 850 : 2100)
    return () => {
      ok = false
      clearInterval(timer)
    }
  }, [room?.code, follow, name])
  const syncKey = JSON.stringify(pos)
  useEffect(() => {
    if (!room?.owner) return
    const publish = () => {
      queue.current = queue.current.then(async () => {
        if (active.current !== room.code) return
        try {
          await request('sync', room.code, name, { pos })
          setOffline(false)
        } catch {
          setOffline(true)
        }
      })
    }
    publish()
    const recover = () => publish()
    window.addEventListener('online', recover)
    return () => window.removeEventListener('online', recover)
  }, [room?.code, syncKey, room?.owner])
  return {
    room,
    name,
    setName,
    code,
    setCode,
    follow,
    offline,
    enter,
    exit,
    comment,
    toggle: (v: boolean) => {
      last.current = -1
      setFollow(v)
      if (v && room) {
        last.current = room.rev
        cb.current(room.pos)
      }
    },
  }
}
export function RoomPanel({
  club,
  copy,
  close,
  toggle,
  discuss,
  leave,
}: {
  club: Club
  copy: (s: string) => void
  close: () => void
  toggle: () => void
  discuss: () => void
  leave: (v: boolean) => Promise<void>
}) {
  const { room, code, name, offline } = club
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState(false)
  async function enter(v: boolean) {
    setError('')
    setBusy(true)
    try {
      await club.enter(v)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const url = location.href.split('#')[0] + '#room=' + room?.code
  return (
    <div className="room">
      {!room ? (
        <>
          <p>邀请朋友一起读。主持人可以带大家在同一段互动上停留，成员随时可以独立探索。</p>
          <label>
            房间昵称
            <input
              maxLength={18}
              placeholder="你希望大家怎样称呼你"
              value={name}
              onChange={(e) => club.setName(e.target.value)}
            />
          </label>
          <label>
            邀请码或邀请链接
            <input
              placeholder="加入已有房间时填写"
              value={code}
              onChange={(e) => club.setCode(e.target.value)}
            />
          </label>
          <div className="actions">
            <button className="secondary" disabled={busy} onClick={() => enter(true)}>
              新建读书会
            </button>
            <button className="primary" disabled={busy || !code.trim()} onClick={() => enter(false)}>
              加入读书会
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="roomcode">
            <div>
              <small>读书会邀请码</small>
              <strong>{room.code}</strong>
            </div>
            <button className="secondary" onClick={() => copy(url)}>
              <Link2 size={15} />
              复制邀请
            </button>
          </div>
          <p>
            {offline
              ? '连接中断，正在重试…'
              : room.owner
                ? '你是主持人。切换视角、回放和暂停会同步给跟随者。'
                : '主持人 · ' + room.host + (room.active ? ' 在线' : ' 暂时离开')}
          </p>
          <div className="people">
            {room.people.map((n, i) => (
              <span key={i}>{n}</span>
            ))}
          </div>
          <div className="actions">
            {!room.owner && (
              <button
                className="primary"
                disabled={!room.active && !club.follow}
                onClick={() => {
                  close()
                  toggle()
                }}
              >
                {club.follow ? '退出跟随' : '跟随主持人'}
              </button>
            )}
            <button className={room.owner ? 'primary' : 'secondary'} onClick={discuss}>
              <MessageCircle size={16} />
              共同讨论
            </button>
          </div>
          <div className="actions">
            <button className="textbtn" onClick={() => leave(false)}>
              离开房间
            </button>
            {room.owner && (
              <button
                className="danger"
                onClick={() => {
                  if (confirm) leave(true).catch((e) => setError(e.message))
                  else setConfirm(true)
                }}
              >
                {confirm ? '确认关闭所有人的房间' : '关闭房间'}
              </button>
            )}
          </div>
        </>
      )}
      {error && (
        <p role="alert" className="danger">
          {error}
        </p>
      )}
      <p className="hint">
        持有邀请码的人可加入并看到房间讨论。请勿填写敏感信息。身份保存在此浏览器中。
        {location.hostname === '127.0.0.1' || location.hostname === 'localhost'
          ? '当前为本机地址，可在另一浏览器测试。异地分享需使用双方可访问的站点地址。'
          : ''}
      </p>
    </div>
  )
}
const drafts = new Map<string, string>()
export function Notes({
  club,
  s,
  e,
  limit,
  base,
  open,
  toast,
  jump,
}: {
  club: Club
  s: Scene
  e: EventRow
  limit: number
  base: number
  open: () => void
  toast: (s: string) => void
  jump: (id: string) => void
}) {
  const [local, setLocal] = useState<Entry[]>(() => read('notes', []))
  const [group, setGroup] = useState(!!club.room),
    [whole, setWhole] = useState(false)
  const [reply, setReply] = useState<Entry | null>(null),
    [busy, setBusy] = useState(false)
  const [until, setUntil] = useState(0),
    [scope, setScope] = useState('scene')
  const shared = group && !!club.room
  const at = reply?.at || (whole && s.end <= limit ? s.id : e.id)
  const draftKey = (shared ? club.room!.code : 'private') + at + (reply?.id || '')
  const [, refresh] = useState(0)
  const value = drafts.get(draftKey) || ''
  function setValue(t: string) {
    if (t) drafts.set(draftKey, t)
    else drafts.delete(draftKey)
    refresh((n) => n + 1)
  }
  const min = Math.max(
    events.get(at)?.end || scenes.find((t) => t.id === at)?.end || e.end,
    reply?.until || 0,
  )
  const data = shared ? club.room!.comments : local
  const rows = data.filter((x) => {
    const thisScene = x.at === s.id || s.events.some((y) => y.id === x.at)
    if (x.until > base && !(thisScene && x.until <= limit)) return false
    return (
      scope === 'every' ||
      (scope === 'step' ? x.at === e.id : scope === 'whole' ? x.at === s.id : thisScene)
    )
  })
  useEffect(() => {
    setReply(null)
    setUntil(0)
  }, [e.id, group, club.room?.code])
  useEffect(() => {
    setGroup(!!club.room)
  }, [club.room?.code])
  async function storeNote(del?: Entry) {
    if (busy || (!del && !value.trim())) return
    const item = {
      at,
      text: value.trim(),
      reply: reply?.id || '',
      until: Math.min(273, Math.max(until, min)),
    }
    setBusy(true)
    try {
      if (shared) await club.comment(del ? 'remove' : 'comment', del ? { comment: del.id } : item)
      else {
        const next = del
          ? local.filter((x) => x.id !== del.id)
          : [...local, { ...item, name: '我', id: String(Date.now()), time: Date.now() }]
        if (!save('notes', next)) throw Error('本地存储不可用，请保存好自己的笔记')
        setLocal(next)
      }
      if (!del) {
        setValue('')
        setReply(null)
        setUntil(0)
        if (scope !== 'every') setScope('scene')
        toast(
          item.until > limit
            ? '已保存，读到相应页码后可见'
            : shared
              ? '已发送到当前房间'
              : '笔记已保存在本机',
        )
      }
    } catch (err) {
      toast((err as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="notes scroll">
      <div className="chips">
        <button className={!shared ? 'on' : ''} onClick={() => setGroup(false)}>
          <LockKeyhole size={13} />
          私人笔记
        </button>
        <button className={shared ? 'on' : ''} onClick={() => (club.room ? setGroup(true) : open())}>
          <Users size={13} />
          房间讨论
        </button>
      </div>
      <div className="notesFor">
        {reply ? (
          <button onClick={() => setReply(null)}>回复 {reply.name} ×</button>
        ) : (
          <select value={at} onChange={(v) => setWhole(v.target.value === s.id)} aria-label="批注位置">
            <option value={e.id}>当前动作 · 第 {s.events.indexOf(e) + 1} 步</option>
            {s.end <= limit && <option value={s.id}>整个场景</option>}
          </select>
        )}
      </div>
      <textarea
        disabled={busy}
        aria-label="笔记内容"
        maxLength={800}
        placeholder={shared ? '写下想与房间成员讨论的观察…' : '此刻你注意到了什么？'}
        value={value}
        onChange={(v) => setValue(v.target.value)}
      />
      <div className="actions">
        <label>
          涉及至{' '}
          <input
            aria-label="涉及页码"
            type="number"
            value={until || min}
            min={min}
            max={273}
            onChange={(v) => setUntil(+v.target.value)}
          />{' '}
          页
        </label>
        <button className="primary" disabled={!value.trim() || busy} onClick={() => storeNote()}>
          <Send size={14} />
          {shared ? '发送' : '保存'}
        </button>
      </div>
      <p className="hint">
        {shared ? '同一房间可见。' : '只在此浏览器保存。'}提及后文时，请标记最晚页码。
      </p>
      <div className="subhead">
        记录 · {rows.length}
        <div className="selectors">
          <select aria-label="记录范围" value={scope} onChange={(v) => setScope(v.target.value)}>
            <option value="scene">本段全部</option>
            <option value="step">仅当前动作</option>
            <option value="whole">仅整段批注</option>
            <option value="every">所有已读记录</option>
          </select>
        </div>
      </div>
      {rows
        .slice()
        .reverse()
        .map((x) => {
          const parent = rows.find((c) => c.id === x.reply)
          const t = locate.get(x.at) || scenes.find((v) => v.id === x.at)
          const step = t?.events.findIndex((v) => v.id === x.at) ?? -1
          if (!t) return <p key={x.id}>原记录已经修订 · P. {x.until}</p>
          return (
            <article key={x.id}>
              <small>
                <button onClick={() => jump(step >= 0 ? x.at : t.events[0].id)}>
                  {night(t.night)} ·{' '}
                  {t.end <= base || (t === s && t.end <= limit) ? t.title : '进行中的互动'} ·{' '}
                  {step >= 0 ? '第 ' + (step + 1) + ' 步' : '整段'}
                </button>
              </small>
              <strong>{x.name || '已移除'}</strong>{' '}
              <small>{new Date(x.time).toLocaleDateString()}</small>
              {parent && (
                <blockquote>
                  <CornerDownRight size={12} />
                  {parent.deleted ? '原评论已删除' : parent.name + ' · ' + parent.text.slice(0, 55)}
                </blockquote>
              )}
              <p>{x.deleted ? '这条讨论已移除' : x.text}</p>
              {!x.deleted && (
                <div className="actions">
                  {shared && <button onClick={() => setReply(x)}>回复</button>}
                  {(!shared || club.room?.owner || x.mine) && (
                    <button
                      aria-label="移除记录"
                      onClick={() => {
                        if (confirm('确认移除这条记录？')) storeNote(x)
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              )}
            </article>
          )
        })}
    </div>
  )
}
