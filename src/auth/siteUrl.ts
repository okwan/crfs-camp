// Builds an absolute address on this site for redirects.
//
// Behind a host's proxy (Render, Railway, Docker), request.url holds the server's internal
// address, such as http://0.0.0.0:10000, which a browser can't open. So use the address the
// browser asked for (the forwarded or Host header), then the configured site address.
export function siteUrl(path: string, request: Request): URL {
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host')
  if (host) {
    const local = /^(localhost|127\.0\.0\.1)(:|$)/.test(host)
    const proto =
      request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() || (local ? 'http' : 'https')
    return new URL(path, `${proto}://${host}`)
  }
  return new URL(path, process.env.NEXT_PUBLIC_SERVER_URL || request.url)
}
