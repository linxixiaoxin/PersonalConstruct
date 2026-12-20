import {events, locate, type Scene} from '../model'
import {lessons} from './nights'
import {theories, topicTheory} from './theories'

export const chapters = lessons.map((lesson, n) => {
  const steps = lesson.moments.map(([id, caption]) => ({event: events.get(id)!, caption}))
  const scene = locate.get(lesson.moments[0][0])!
  return {...lesson, n, steps, scene}
})

export function canRead(chapter: typeof chapters[number], base: number, current: Scene, limit: number) {
  return chapter.scene.end <= (chapter.scene === current ? limit : base)
}

export function theoryFor(s: Scene) {
  return chapters[s.night].scene === s ? chapters[s.night].concepts[0] : topicTheory[s.tag] || 'field'
}

export function relatedTheory(s: Scene) {
  const id = theoryFor(s)
  return {name: theories[id].name, study: 'theory/' + id}
}
