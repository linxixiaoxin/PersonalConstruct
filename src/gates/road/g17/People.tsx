import { useState } from 'react'
import {
  Radio,
  Users,
  MessageCircle,
  PackageOpen,
  Footprints,
  X,
  ChevronRight,
  ArrowLeft,
  MapPin,
  Check,
  Clock3,
} from 'lucide-react'
import type { Game } from './G17'
import { residents, goods, stageNames } from './residents'
import { dayOf, stamp, target } from './community'
import { places, metres } from './route'
import { actor } from '../types'
import { dist } from '../simGeometry'
import './people.css'

const ink = (n: number) => '#' + n.toString(16).padStart(6, '0')
function Badge({ id }: { id: number }) {
  return (
    <span className="g17Badge" style={{ background: ink(residents[id].color) }}>
      {residents[id].name[0]}
    </span>
  )
}
export function PeopleHud({ t, app }: Game) {
  const c = t.people,
    s = t.s,
    v = c.visitor,
    story = c.story
  return (
    <>
      <div className="g17Social">
        <button onClick={() => app.board()} aria-label="沿途人物（N）">
          <Users size={16} />
          {c.now}
          <kbd>N</kbd>
        </button>
        <button onClick={() => app.board('wire')} aria-label="沿线广播">
          <Radio size={15} />
          {c.away
            ? '离开了 ' + c.away + ' 小时'
            : story.title + '　' + Math.min(story.count, story.need) + ' / ' + story.need}
        </button>
        {v.parcel >= 0 && (
          <small>
            {goods[v.parcel]} → {places[target(v.parcel)].name}
          </small>
        )}
        {c.error && <small>{c.error}</small>}
      </div>
      {!s.driving &&
        !app.modal &&
        [...app.labels].map(([id, pos]) => (
          <button
            className="g17Name"
            key={id}
            style={{ left: pos.x, top: pos.y, borderBottomColor: ink(residents[id].color) }}
            aria-label={'走近' + residents[id].name}
            onClick={() => app.visit(id)}
          >
            {c.nearby(s, id) ? <MessageCircle /> : <Footprints />}
            {residents[id].name}
          </button>
        ))}
    </>
  )
}

function Resident({ t, app, id }: { t: Game['t']; app: Game['app']; id: number }) {
  const c = t.people,
    r = residents[id],
    p = c.data.people[id],
    v = c.visitor
  const [reply, say] = useState('')
  const known = v.asked.includes(id),
    met = v.met.includes(id),
    close = c.nearby(t.s, id)
  const current = p.at
  const actions = (choice: Parameters<typeof c.act>[2]) => {
    say(c.act(t.s, id, choice))
    app.save()
    app.show('people')
  }
  const go = () => app.visit(id)
  const task = p.journey ? p.job : places[current].name + '　·　' + (close ? p.job : '在站')
  return (
    <div className="g17Biography">
      <div className="g17Identity">
        <Badge id={id} />
        <div>
          <b>
            {r.name}　{r.job}
          </b>
          <small>
            {r.age} 岁　·　{task}
          </small>
        </div>
      </div>
      {close ? (
        <div className="g17Speech">「{reply || r.voice}」</div>
      ) : (
        <p>
          {met ? '你们见过面。' : '只在值班表上见过这个名字。'}
          {p.journey
            ? '对方还在路上。'
            : t.s.driving
              ? '停车下车后可以当面交谈。'
              : '走近后可以交谈或交接货物。'}
        </p>
      )}
      {close ? (
        <div className="g17TalkActions">
          <button onClick={() => actions('ask')}>{known ? '问问近况' : '听听来历'}</button>
          <button disabled={v.helped === dayOf(c.hour)} onClick={() => actions('help')}>
            {v.helped === dayOf(c.hour) ? '今天已帮过忙' : '一起备货'}
          </button>
          {v.parcel < 0 ? (
            <button onClick={() => actions('take')}>捎走{goods[current]}</button>
          ) : target(v.parcel) === current ? (
            <button className="primary" onClick={() => actions('give')}>
              交付{goods[v.parcel]}
            </button>
          ) : null}
        </div>
      ) : (
        !p.journey &&
        !t.s.driving &&
        dist(c.pose(id), t.s.hero) < 55 && (
          <button className="primary" onClick={go}>
            走近交谈
          </button>
        )
      )}
      {close && (
        <small>
          每天可帮一人备货。
          {v.parcel < 0
            ? '可捎一份' + goods[current] + '到' + places[target(current)].name + '。'
            : '车上有' + goods[v.parcel] + '，请交给' + places[target(v.parcel)].name + '的人。'}
        </small>
      )}
      {known && (
        <>
          <h4>他人眼中的{r.name}</h4>
          <p>
            {r.story} {r.manner}。
          </p>
          <h4>曾经谈起的心愿</h4>
          <div className="g17Wishes">
            {r.goals.map((goal, i) => (
              <span className={i < p.stage ? 'done' : i === p.stage ? 'pursuing' : ''} key={goal}>
                {i < p.stage ? <Check size={13} /> : null}
                {i > p.stage ? '尚未提起' : goal}
              </span>
            ))}
          </div>
          <h4>人际往来</h4>
          {r.bonds.map(([other, line, initial], k) => (
            <button
              key={other}
              className="g17Relation"
              onClick={() => {
                app.who = other
                app.show('people')
              }}
            >
              <Badge id={other} />
              <div>
                <b>{residents[other].name}</b>
                <small>
                  {line}
                  {p.ties[k] > initial ? '，近来更多走动' : p.ties[k] < initial ? '，近来少有往来' : ''}
                </small>
              </div>
              <ChevronRight />
            </button>
          ))}
        </>
      )}
      {v.mem[id]?.length || (close && p.notes.length) ? (
        <>
          <h4>{close ? '聊到的往事' : '相遇记录'}</h4>
          {[...(v.mem[id] ?? []), ...(close ? p.notes.slice(0, 4) : [])].map((n, i) => (
            <small className="g17Fact" key={i}>
              {n}
            </small>
          ))}
        </>
      ) : null}
    </div>
  )
}

export function ResidentsPanel({ t, app }: Game) {
  const c = t.people,
    story = c.story,
    s = t.s,
    site = t.near.id,
    v = c.visitor
  const [filter, setFilter] = useState(-1)
  const close = () => app.show('')
  const tab = app.tab
  const chosen = app.who
  const contact = (id: number) => {
    app.who = id
    app.show('people')
  }
  const roster =
    tab === 'local'
      ? residents.filter((r) => c.data.people[r.id].at === site && !c.data.people[r.id].journey)
      : residents.filter((r) => filter === -1 || r.home === filter)
  const jobs = c.data.news.filter((e) => e.kind === 'story')
  const title =
    chosen >= 0 ? '人物往来' : tab === 'wire' ? '沿线广播' : tab === 'list' ? '公路名册' : places[site].name
  return (
    <div className="g17Overlay" onClick={close}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label="沿途人物"
        className="g17Board"
        onClick={(e) => e.stopPropagation()}
      >
        <header>
          {chosen >= 0 && (
            <button aria-label="返回名单" onClick={() => app.board(tab)}>
              <ArrowLeft />
            </button>
          )}
          <b>{title}</b>
          <small>{c.now}</small>
          <button aria-label="关闭" onClick={close}>
            <X />
          </button>
        </header>
        {chosen >= 0 ? (
          <Resident id={chosen} t={t} app={app} key={chosen} />
        ) : (
          <>
            <nav>
              {[
                ['local', '本站'],
                ['list', '人物 ' + v.met.length + '/20'],
                ['wire', '广播'],
              ].map(([key, name]) => (
                <button
                  key={key}
                  aria-pressed={tab === key}
                  onClick={() => {
                    app.board(key)
                    if (key === 'wire') c.away = 0
                  }}
                >
                  {name}
                </button>
              ))}
            </nav>
            <div className="g17Objective">
              <b>
                <Radio size={16} />
                {story.title}
                <span>
                  {Math.min(story.need, story.count)} / {story.need} {goods[story.id]}
                </span>
              </b>
              <small>
                {stamp(story.due)} 前送至{places[story.to].name}
              </small>
              <small>
                {story.count >= story.need
                  ? '已备齐，等接收站确认。'
                  : '可在' + places[story.id].name + '帮忙装车，或亲自送一份。'}
              </small>
            </div>
            {v.parcel >= 0 && (
              <p>
                <PackageOpen size={15} />　{residents[v.from].name}托付的{goods[v.parcel]} →{' '}
                {places[target(v.parcel)].name}
              </p>
            )}
            {tab === 'wire' ? (
              <>
                <div className="g17Catchup">
                  <label>
                    <input
                      type="checkbox"
                      checked={c.data.offline}
                      onChange={(e) => {
                        c.data.offline = e.target.checked
                        app.save()
                        app.show('people')
                      }}
                    />{' '}
                    离线时居民继续行动
                  </label>
                  <small>离开页面每分钟推进一小时，每次最多两天。只结算居民活动，不移动房车。</small>
                </div>
                <div className="g17Results">
                  {stageNames.map((name, i) => (
                    <span key={name} className={c.outcome[i] > 0 ? 'done' : c.outcome[i] < 0 ? 'failed' : ''}>
                      {name} · {c.outcome[i] > 0 ? '已解决' : c.outcome[i] < 0 ? '受阻' : '待定'}
                    </span>
                  ))}
                </div>
                {jobs.length > 0 && (
                  <>
                    <h4>最近的救援结果</h4>
                    <p>{jobs[0].line}</p>
                  </>
                )}
                <h4>沿线消息</h4>
                {c.data.news.map((n, i) => (
                  <div className="g17Bulletin" key={i}>
                    <small>
                      {stamp(n.h)}　·　{places[n.site].name}
                    </small>
                    <div>{n.line}</div>
                  </div>
                ))}
              </>
            ) : (
              <>
                {tab === 'list' ? (
                  <select
                    aria-label="按常驻地筛选"
                    value={filter}
                    onChange={(e) => setFilter(Number(e.target.value))}
                  >
                    <option value="-1">所有常驻地</option>
                    {places.map((p) => (
                      <option value={p.id} key={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p>
                    <MapPin size={15} />　{goods[site]}库存 {c.data.stocks[site]}　·　{roster.length} 人在站
                  </p>
                )}
                {roster.map((r) => {
                  const person = c.data.people[r.id],
                    a = actor(s),
                    pose = c.pose(r.id),
                    d = dist(a, pose)
                  const near = c.nearby(s, r.id)
                  return (
                    <button
                      className="g17Person"
                      key={r.id}
                      onClick={() => (near ? app.visit(r.id) : contact(r.id))}
                    >
                      <Badge id={r.id} />
                      <div>
                        <b>
                          {r.name} <em>{r.job}</em>
                        </b>
                        <small>
                          {person.journey
                            ? person.job
                            : d < 36
                              ? person.job
                              : places[person.at].name + (v.met.includes(r.id) ? ' · 见过' : '')}
                        </small>
                      </div>
                      <span>{person.journey ? '在途' : near ? '交谈' : metres(d)}</span>
                      <ChevronRight />
                    </button>
                  )
                })}
                <small className="g17BoardHelp">
                  <Clock3 size={14} />　
                  {tab === 'list'
                    ? '按常驻地查找人物，运送物资时会离开岗位。'
                    : '下车后点击人物头顶的姓名，或按 Q 找最近的人。'}
                </small>
              </>
            )}
          </>
        )}
        {c.error && <p>{c.error}</p>}
      </section>
    </div>
  )
}
