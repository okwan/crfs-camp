/** A mailto link that opens an email to the camp about sponsoring one thing. */
export function sponsorMailto(email: string, subject: string): string {
  return `mailto:${email}?subject=${encodeURIComponent(subject)}`
}

/** Only http(s) links become sponsor website links; anything else is shown without a link. */
export function safeWebsite(url: string | null | undefined): string | null {
  const raw = url?.trim()
  if (!raw) return null
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`
  try {
    const u = new URL(withScheme)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null
  } catch {
    return null
  }
}
