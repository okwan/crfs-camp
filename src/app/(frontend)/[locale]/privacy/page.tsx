import type { Metadata } from 'next'

import { LegalPage } from '@/components/LegalPage'
import { isLocale } from '@/i18n/config'
import { getLegalDictionary } from '@/i18n/legal'

// The header checks who is signed in, so render on each request (no database at build time).
export const dynamic = 'force-dynamic'

export async function generateMetadata(props: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await props.params
  return { title: isLocale(locale) ? getLegalDictionary(locale).privacy.title : undefined }
}

export default async function PrivacyPage(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  return <LegalPage locale={locale} kind="privacy" />
}
