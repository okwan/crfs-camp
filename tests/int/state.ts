// Request state shared by the fakes in setup.ts and the tests. Imports nothing from the app,
// so the setup file doesn't load app modules before a test file's vi.mock() calls apply.
let headers = new Headers()
export const testHeaders = () => headers
export const replaceHeaders = (h: Headers) => {
  headers = h
}

const waiting: (() => unknown)[] = []
export const queueBackground = (work: () => unknown) => void waiting.push(work)
/** Does the work queued with runInBackground, the way Next.js does once the response is sent. */
export async function settleBackground() {
  while (waiting.length) {
    try {
      await waiting.shift()!()
    } catch {
      // runInBackground reports its own errors
    }
  }
}
