'use client'

import FullCalendar, {
  type CalendarRef,
  type DatesSetInfo,
  type EventClickInfo,
} from '@fullcalendar/react'
import dayGridPlugin from '@fullcalendar/react/daygrid'
import listPlugin from '@fullcalendar/react/list'
import zhLocale from '@fullcalendar/react/locales/zh-cn'
import breezyTheme from '@fullcalendar/react/themes/breezy'
import timeGridPlugin from '@fullcalendar/react/timegrid'
import React, { useEffect, useMemo, useRef, useState } from 'react'

import '@fullcalendar/react/skeleton.css'
import '@fullcalendar/react/themes/breezy/theme.css'

import type { Locale } from '@/i18n/config'
import { activityEvents, dayEvents, hoursShown, type CalendarCamp } from '@/schedule/calendar'
import type { OutsideEvent } from '@/schedule/googleCalendar'

export type CalendarLabels = {
  allWeeks: string
  month: string
  week: string
  list: string
  today: string
  noEvents: string
  crfsEvents: string
  addGoogle: string
  addOther: string
  subscribeHint: string
  hours: string
  /** 'Day {n}' */
  day: string
}

export type CalendarProps = {
  locale: Locale
  camps: (CalendarCamp & { dates: string; hours: string })[]
  outside: OutsideEvent[]
  labels: CalendarLabels
  /** The first camp day, so the calendar opens on the camp summer rather than today. */
  initialDate: string
}

// Pastels from the holo foil, each with dark text (all above 9:1 with --ink).
const COLORS = ['#8fd3ea', '#f2b8c8', '#fdd98a', '#a9e0b8', '#b3c3f7', '#d9b8ef']
const OUTSIDE = '#e4dfeb'
const INK = '#1f1b29'

const PHONE = '(max-width: 640px)'

const usePhone = () => {
  const [phone, setPhone] = useState(() => window.matchMedia(PHONE).matches)
  useEffect(() => {
    const mq = window.matchMedia(PHONE)
    const update = () => setPhone(mq.matches)
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])
  return phone
}

export default function CalendarView({
  locale,
  camps,
  outside,
  labels,
  initialDate,
}: CalendarProps) {
  const ref = useRef<CalendarRef>(null)
  const phone = usePhone()
  const [selected, setSelected] = useState<number | 'all'>('all')
  const [view, setView] = useState('dayGridMonth')
  // This component only renders in the browser (see ScheduleCalendar), so window is there.
  const feed = useMemo(() => {
    const url = new URL(`/${locale}/schedule/calendar.ics`, window.location.origin)
    const webcal = url.href.replace(/^https?:/, 'webcal:')
    return {
      google: `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`,
      webcal,
    }
  }, [locale])

  const colorOf = useMemo(
    () => new Map(camps.map((c, i) => [c.id, COLORS[i % COLORS.length]])),
    [camps],
  )
  const hours = useMemo(() => hoursShown(camps), [camps])

  const events = useMemo(() => {
    const shown = selected === 'all' ? camps : camps.filter((c) => c.id === selected)
    const month = view === 'dayGridMonth'
    const campEvents = shown.flatMap((c) =>
      (month ? dayEvents(c) : activityEvents(c)).map((e) => ({
        id: e.id,
        // On a phone's month grid only the camp's name fits in a day.
        title: month
          ? phone
            ? c.name
            : e.title
          : shown.length === 1
            ? e.title
            : `${e.title} · ${c.name}`,
        start: e.start,
        end: e.end,
        color: colorOf.get(c.id),
        contrastColor: INK,
        extendedProps: { campId: c.id, place: e.place },
      })),
    )
    if (selected !== 'all') return campEvents
    return [
      ...campEvents,
      ...outside.map((e) => ({
        id: `g-${e.id}`,
        title: e.title,
        start: e.start,
        end: e.end ?? undefined,
        allDay: e.allDay,
        color: OUTSIDE,
        contrastColor: INK,
        extendedProps: { place: e.place, outside: true },
      })),
    ]
  }, [camps, outside, selected, view, colorOf, phone])

  // Read the screen width at the moment of the tap (the phone flag can lag a render behind).
  // Phones show the picked week as a day-by-day list of their own (see Agenda) instead.
  const detailView = () => 'timeGridWeek'

  const pick = (id: number | 'all') => {
    setSelected(id)
    window.history.replaceState(null, '', id === 'all' ? window.location.pathname : `#camp-${id}`)
    const api = ref.current?.getApi()
    if (!api) return
    if (id === 'all') api.changeView('dayGridMonth', initialDate)
    else if (!window.matchMedia(PHONE).matches)
      api.changeView(detailView(), camps.find((c) => c.id === id)?.firstDay)
  }

  // Links like /schedule#camp-12 (from a ticket) open on that camp's week.
  const opened = useRef(false)
  useEffect(() => {
    if (opened.current) return
    opened.current = true
    const id = Number(window.location.hash.match(/^#camp-(\d+)$/)?.[1])
    if (id && camps.some((c) => c.id === id)) requestAnimationFrame(() => pick(id))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const picked = selected === 'all' ? null : (camps.find((c) => c.id === selected) ?? null)

  const onEventClick = (info: EventClickInfo) => {
    const api = ref.current?.getApi()
    if (!api || api.view.type !== 'dayGridMonth') return
    const campId = info.event.extendedProps.campId as number | undefined
    if (window.matchMedia(PHONE).matches) {
      if (!campId) return
      pick(campId)
      const date = info.event.startStr.slice(0, 10)
      requestAnimationFrame(() =>
        document.getElementById(`day-${date}`)?.scrollIntoView({ block: 'start' }),
      )
      return
    }
    api.changeView(detailView(), info.event.start ?? undefined)
  }

  return (
    <div className="cal">
      <div className="cal-weeks" role="group" aria-label={labels.allWeeks}>
        <button
          type="button"
          className="cal-week"
          aria-pressed={selected === 'all'}
          onClick={() => pick('all')}
        >
          <span className="cal-week-name">{labels.allWeeks}</span>
        </button>
        {camps.map((c) => (
          <button
            key={c.id}
            type="button"
            className="cal-week"
            aria-pressed={selected === c.id}
            onClick={() => pick(c.id)}
            style={{ '--swatch': colorOf.get(c.id) } as React.CSSProperties}
          >
            <span className="cal-week-name">{c.name}</span>
            <span className="cal-week-dates">{c.dates}</span>
          </button>
        ))}
      </div>

      {picked && (
        <p className="cal-week-hours">
          {labels.hours}: {picked.hours}
          {picked.location ? ` · ${picked.location}` : ''}
        </p>
      )}

      {phone && picked && <Agenda camp={picked} locale={locale} dayLabel={labels.day} />}

      <div className="cal-frame" hidden={phone && !!picked}>
        <FullCalendar
          ref={ref}
          plugins={[dayGridPlugin, timeGridPlugin, listPlugin, breezyTheme]}
          scopeClass="cal-scope"
          locale={locale === 'zh' ? zhLocale : 'en'}
          initialView="dayGridMonth"
          initialDate={initialDate}
          firstDay={0}
          height="auto"
          headerToolbar={{
            start: 'prev,next',
            center: 'title',
            end: phone ? '' : 'dayGridMonth,timeGridWeek,listWeek',
          }}
          toolbarLayout="wrap"
          buttons={{
            dayGridMonth: { text: labels.month },
            timeGridWeek: { text: labels.week },
            listWeek: { text: labels.list },
            today: { text: labels.today },
          }}
          navLinks
          events={events}
          eventDisplay="block"
          fixedWeekCount={false}
          blockEventClass="cal-block"
          listDayClass="cal-lday"
          listDayHeaderClass="cal-lday-head"
          listItemEventInnerClass="cal-li-inner"
          listItemEventTitleClass="cal-li-title"
          dayMaxEvents={phone ? 2 : 4}
          slotMinTime={hours.min}
          slotMaxTime={hours.max}
          // Tall enough that a 15-minute break is a readable line and a half hour fits name + time.
          slotMinHeight={62}
          eventMinHeight={26}
          allDaySlot={outside.some((e) => e.allDay)}
          expandRows
          eventClick={onEventClick}
          datesSet={(info: DatesSetInfo) => setView(info.view.type)}
          noEventsContent={labels.noEvents}
          views={{
            dayGridMonth: { displayEventTime: false },
            timeGridWeek: { weekends: false },
          }}
          eventContent={({ event, timeText, timeClass, titleClass }) => {
            const place = event.extendedProps.place as string | null
            if (view === 'timeGridWeek' && !event.allDay) {
              const mins = event.start && event.end ? (+event.end - +event.start) / 60000 : 30
              return (
                <div
                  className={`cal-act${mins < 30 ? ' is-short' : mins < 45 ? ' is-half' : ''}`}
                  title={[timeText, event.title, place].filter(Boolean).join(' · ')}
                >
                  <span className="cal-act-name">{event.title}</span>
                  <span className="cal-act-time">{timeText}</span>
                  {place && <span className="cal-act-place">{place}</span>}
                </div>
              )
            }
            return (
              <>
                {timeText && <div className={timeClass}>{timeText}</div>}
                <div className={titleClass}>
                  {event.title}
                  {place && view !== 'dayGridMonth' && (
                    <span className="cal-place"> · {place}</span>
                  )}
                </div>
              </>
            )
          }}
        />
      </div>

      <div className="cal-legend">
        {outside.length > 0 && (
          <span className="cal-legend-item">
            <span className="cal-dot" style={{ background: OUTSIDE }} aria-hidden="true" />
            {labels.crfsEvents}
          </span>
        )}
      </div>

      <div className="cal-subscribe">
        <a className="btn btn-quiet" href={feed.google} target="_blank" rel="noopener noreferrer">
          {labels.addGoogle}
        </a>
        <a className="cal-subscribe-other" href={feed.webcal}>
          {labels.addOther}
        </a>
        <p className="hint">{labels.subscribeHint}</p>
      </div>
    </div>
  )
}

const fmtDay = (date: string, locale: Locale) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString(locale === 'zh' ? 'zh-CN' : 'en-CA', {
    timeZone: 'UTC',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })

const fmtTime = (hhmm: string, locale: Locale) => {
  const [h, m] = hhmm.split(':').map(Number)
  return new Date(Date.UTC(2000, 0, 1, h, m)).toLocaleTimeString(
    locale === 'zh' ? 'zh-CN' : 'en-CA',
    {
      timeZone: 'UTC',
      hour: 'numeric',
      minute: '2-digit',
    },
  )
}

/** A phone's view of one week: each day with its activities, full width, nothing cut off. */
function Agenda({
  camp,
  locale,
  dayLabel,
}: {
  camp: CalendarCamp
  locale: Locale
  dayLabel: string
}) {
  return (
    <ol className="days cal-agenda">
      {camp.days.map((d) => (
        <li key={d.date} id={`day-${d.date}`} className="day">
          <h3 className="day-head">
            <span className="day-num">{dayLabel.replace('{n}', String(d.day))}</span>
            <span className="day-date">{fmtDay(d.date, locale)}</span>
            {d.theme && <span className="day-theme">{d.theme}</span>}
          </h3>
          <table className="day-items">
            <tbody>
              {(d.items.length > 0
                ? d.items
                : [{ start: d.start, end: d.end, activity: camp.name, place: camp.location }]
              ).map((it, i) => (
                <tr key={i}>
                  <td className="item-time">
                    <time>{fmtTime(it.start, locale)}</time>
                    {it.end && (
                      <>
                        {' – '}
                        <time>{fmtTime(it.end, locale)}</time>
                      </>
                    )}
                  </td>
                  <td className="item-activity">{it.activity}</td>
                  <td className="item-place">{it.place}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </li>
      ))}
    </ol>
  )
}
