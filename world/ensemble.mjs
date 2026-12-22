import { randomBytes } from 'node:crypto'
import { ensure } from './errors.mjs'

// Ballots are sealed until the whole table has voted. Re-read after a write conflict.
export async function ensemble(db, uid, p, now) {
  const create = p.action === 'create'
  const code = create ? randomBytes(8).toString('hex') : p.code
  ensure(typeof code === 'string' && /^[0-9a-f]{16}$/.test(code), '请填写完整的房间码。')
  const key = 'ensemble/' + code
  for (let attempt = 0; attempt < 5; attempt++) {
    const row = create ? null : await db.getWithMetadata(key, { type: 'json' })
    const room = create
      ? {
          members: [uid],
          path: '',
          votes: {},
          tallies: [],
          phase: 'waiting',
          expires: now + 86400000,
        }
      : row?.data
    ensure(room && room.expires > now && room.phase !== 'closed', '房间已关闭或过期。')
    const { members, votes, path } = room
    const waiting = room.phase === 'waiting'
    if (p.action === 'join' && !members.includes(uid)) {
      ensure(waiting && members.length < 6, '已经开始或座位已满。')
      members.push(uid)
    }
    const seat = members.indexOf(uid)
    ensure(seat >= 0, '请先加入房间。')
    const host = seat === 0
    let left = false
    switch (p.action) {
      case 'create':
      case 'join':
      case 'read':
        break
      case 'start':
        ensure(host && waiting && members.length >= 2, '至少两人，由房主开始。')
        room.phase = 'playing'
        break
      case 'vote':
        ensure(room.phase === 'playing' && p.at === path.length, '本轮已经结束。')
        ensure([0, 1, 2].includes(p.pick) && votes[uid] === undefined, '每人每晚只能选一次。')
        votes[uid] = p.pick
        break
      case 'leave':
        if (host) {
          room.phase = 'closed'
          room.members = []
          room.votes = {}
          room.tallies = []
          room.path = ''
        } else {
          members.splice(seat, 1)
          delete votes[uid]
          if (members.length < 2 && room.phase === 'playing') room.phase = 'waiting'
        }
        left = true
        break
      default:
        ensure(false)
    }
    if (room.phase === 'playing' && members.every((id) => votes[id] !== undefined)) {
      const counts = [0, 1, 2].map((i) => members.filter((id) => votes[id] === i).length)
      const order = members.map((_, i) => members[(path.length + i) % members.length])
      const winner = order.find((id) => counts[votes[id]] === Math.max(...counts))
      room.tallies.push(counts)
      room.path += String(votes[winner])
      room.votes = {}
      if (room.path.length === 12) room.phase = 'done'
    }
    if (p.action !== 'read') {
      const result = await db.setJSON(
        key,
        room,
        row ? { onlyIfMatch: row.etag } : { onlyIfNew: true },
      )
      if (!result.modified) {
        ensure(!create, '请重新创建房间。')
        continue
      }
    }
    if (left) return { left: true }
    return {
      code,
      seat,
      phase: room.phase,
      size: members.length,
      path: room.path,
      tallies: room.tallies,
      mine: room.votes[uid] ?? null,
      submitted: Object.keys(room.votes).length,
    }
  }
  ensure(false, '大家同时操作了，请再试一次。')
}
