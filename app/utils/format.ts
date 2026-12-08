import { UNKNOWN_KEY, type Group, type GroupBy } from './group'

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/
const MONTH = /^(\d{4})-(\d{2})$/
const WEEK = /^(\d{4})-W(\d{2})$/
const CREATED = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2}):(\d{2})/

/**
 * Heading for a group. Time keys are formatted for the reader's locale; entity groups use their label.
 * Dates are formatted in UTC on purpose: the manifest times are "wall clock at the place of the shot",
 * so the viewer's own timezone must never shift them.
 */
export function formatGroupTitle(
  by: GroupBy,
  group: Pick<Group, 'key' | 'label'>,
  locale?: string,
  unknownLabel = 'Unknown',
): string {
  if (group.key === UNKNOWN_KEY) return unknownLabel
  if (by === 'day') {
    const m = DAY.exec(group.key)
    if (m) return new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeZone: 'UTC' }).format(Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!))
  } else if (by === 'month') {
    const m = MONTH.exec(group.key)
    if (m) return new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long', timeZone: 'UTC' }).format(Date.UTC(+m[1]!, +m[2]! - 1, 1))
  } else if (by === 'week') {
    const m = WEEK.exec(group.key)
    if (m) return `${m[1]} · W${+m[2]!}`
  }
  return group.label || group.key
}

/** 'YYYY-MM-DDTHH:mm:ss' -> '3 Oct 2026, 15:32' (locale-dependent), unaffected by the viewer's timezone. */
export function formatCreated(created: string, locale?: string): string {
  const m = CREATED.exec(created)
  if (!m) return created
  const [y, mo, d, h, mi, s] = m.slice(1).map(Number) as [number, number, number, number, number, number]
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(
    Date.UTC(y, mo - 1, d, h, mi, s),
  )
}
