'use client'

import dynamic from 'next/dynamic'
import React from 'react'

import type { CalendarProps } from './CalendarView'

// The calendar library only runs in the browser; show a calm placeholder until it arrives.
const CalendarView = dynamic(() => import('./CalendarView'), {
  ssr: false,
  loading: () => <div className="cal-skeleton" aria-hidden="true" />,
})

export function ScheduleCalendar(props: CalendarProps) {
  return <CalendarView {...props} />
}
