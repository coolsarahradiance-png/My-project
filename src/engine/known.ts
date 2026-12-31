import { glossOf } from '../core/gloss'
import { meta } from '../core/lang'
import { topics } from '../course/topics'
import type { ItemId } from '../core/types'

const inCourse = new Set<string>(topics.flatMap(t => t.content?.order ?? []))
/** Есть ли такая вещь в этой версии приложения. */
export function analyzable(i: string): i is ItemId {
  return inCourse.has(i) || i.startsWith('w:') && Object.hasOwn(meta, i.slice(2)) || /^[vnd]:/.test(i) && !!glossOf(i as ItemId)
}
