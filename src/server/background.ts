import { after } from 'next/server'

/**
 * Runs work after the response is sent. On Vercel the function stays alive until it finishes
 * (a plain setTimeout would be frozen with the function). Outside a request, such as in a
 * script, it just starts the work.
 */
export function runInBackground(work: () => Promise<unknown>, onError: (err: unknown) => void) {
  const run = () => work().catch(onError)
  try {
    after(run)
  } catch {
    void run()
  }
}
