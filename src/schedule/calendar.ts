import { TZ } from '../signup/dates'

/**
 * Turns camps and their day-by-day schedules into calendar events. The calendar on the schedule
 * page and the .ics feed (for Google Calendar, Apple Calendar, Outlook) both use these, so the two
 * always agree. Times are plain Vancouver clock times ("2027-07-05T09:00"), never converted.
 */

export const DEFAULT_START = '09:00'
export const DEFAULT_END = '13:00'

type ScheduleItem = {
  id?: string | null
  start: string
  end?: string | null
  activity: string
  place?: string | null
}

export type CalendarCampInput = {
  id: number
  name: string
  startDate: string
  endDate: string
  dailyStart?: string | null
  dailyEnd?: string | null
  location?: string | null
  schedule?: { day: number; theme?: string | null; items?: ScheduleItem[] | null }[] | null
}

export type CampDay = {
  /** YYYY-MM-DD, the Vancouver calendar date. */
  date: string
  /** 1 = the camp's first day. */
  day: number
  theme: string | null
  start: string
  end: string
  items: { start: string; end: string | null; activity: string; place: string | null }[]
}

export type CalendarCamp = {
  id: number
  name: string
  location: string | null
  start: string
  end: string
  firstDay: string
  lastDay: string
  days: CampDay[]
}

/** The Vancouver calendar date of an ISO timestamp, as YYYY-MM-DD. */
export const localDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-CA', { timeZone: TZ })

/** YYYY-MM-DD plus n days. */
export const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

const pad = (hhmm: string) => (hhmm.length === 4 ? `0${hhmm}` : hhmm)

/** Every day from the camp's start date to its end date, with that day's activities if set. */
export function toCalendarCamp(camp: CalendarCampInput): CalendarCamp {
  const start = pad(camp.dailyStart || DEFAULT_START)
  const end = pad(camp.dailyEnd || DEFAULT_END)
  const firstDay = localDate(camp.startDate)
  const lastDay = localDate(camp.endDate)
  const byDay = new Map((camp.schedule ?? []).map((d) => [d.day, d]))
  const days: CampDay[] = []
  // A camp longer than ~2 months is a typo; don't draw hundreds of days.
  for (let n = 1, date = firstDay; date <= lastDay && n <= 70; n++, date = addDays(date, 1)) {
    const planned = byDay.get(n)
    days.push({
      date,
      day: n,
      theme: planned?.theme || null,
      start,
      end,
      items: [...(planned?.items ?? [])]
        .sort((a, b) => pad(a.start).localeCompare(pad(b.start)))
        .map((it) => ({
          start: pad(it.start),
          end: it.end ? pad(it.end) : null,
          activity: it.activity,
          place: it.place || null,
        })),
    })
  }
  return {
    id: camp.id,
    name: camp.name,
    location: camp.location || null,
    start,
    end,
    firstDay,
    lastDay,
    days,
  }
}

export type CalendarEvent = {
  id: string
  title: string
  start: string
  end: string
  campId: number
  place: string | null
  /** 'day' = the whole camp day (month view); 'activity' = one row of the day's schedule. */
  kind: 'day' | 'activity'
}

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

const plusMinutes = (hhmm: string, add: number) => {
  const t = Math.min(minutes(hhmm) + add, 23 * 60 + 59)
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

/** One event per camp day, titled with the camp's name and the day's theme. */
export function dayEvents(camp: CalendarCamp): CalendarEvent[] {
  return camp.days.map((d) => ({
    id: `${camp.id}-${d.date}`,
    title: d.theme ? `${camp.name} · ${d.theme}` : camp.name,
    start: `${d.date}T${d.start}`,
    end: `${d.date}T${d.end}`,
    campId: camp.id,
    place: camp.location,
    kind: 'day',
  }))
}

/**
 * One event per activity. An activity with no end time runs until the next one starts (or the end
 * of the day). A day with no activities yet shows as one block for the whole camp day.
 */
export function activityEvents(camp: CalendarCamp): CalendarEvent[] {
  return camp.days.flatMap((d) => {
    if (d.items.length === 0) return dayEvents({ ...camp, days: [d] })
    return d.items.map((it, i) => {
      const next = d.items[i + 1]?.start
      let end =
        it.end ??
        (next && next > it.start ? next : d.end > it.start ? d.end : plusMinutes(it.start, 30))
      if (end <= it.start) end = plusMinutes(it.start, 30)
      return {
        id: `${camp.id}-${d.date}-${i}`,
        title: it.activity,
        start: `${d.date}T${it.start}`,
        end: `${d.date}T${end}`,
        campId: camp.id,
        place: it.place ?? camp.location,
        kind: 'activity' as const,
      }
    })
  })
}

/** The earliest and latest clock times any camp day uses, for the week view's hours. */
export function hoursShown(camps: CalendarCamp[]) {
  let min = DEFAULT_START
  let max = DEFAULT_END
  for (const c of camps) {
    for (const d of c.days) {
      const starts = [d.start, ...d.items.map((i) => i.start)]
      const ends = [d.end, ...d.items.map((i) => i.end ?? i.start)]
      for (const s of starts) if (s < min) min = s
      for (const e of ends) if (e > max) max = e
    }
  }
  // Half an hour of air on each side, on whole hours.
  const from = Math.max(0, Math.floor((minutes(min) - 30) / 60))
  const to = Math.min(24, Math.ceil((minutes(max) + 30) / 60))
  return { min: `${String(from).padStart(2, '0')}:00`, max: `${String(to).padStart(2, '0')}:00` }
}
