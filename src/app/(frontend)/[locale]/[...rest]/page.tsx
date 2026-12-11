import { notFound } from 'next/navigation'

/** Any address under /en or /zh that isn't a page: show our own "can't find that page". */
export default function Missing() {
  notFound()
}
