// Request state shared by the fakes in setup.ts and the tests. Imports nothing from the app,
// so the setup file doesn't load app modules before a test file's vi.mock() calls apply.
let headers = new Headers()
export const testHeaders = () => headers
export const replaceHeaders = (h: Headers) => {
  headers = h
}

const pending: Promise<unknown>[] = []
export const trackBackground = (p: Promise<unknown>) => pending.push(p.catch(() => {}))
/** Waits for work started with runInBackground. */
export async function settleBackground() {
  while (pending.length) await pending.shift()
}
