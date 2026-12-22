import type { Payload, PayloadHandler, PayloadRequest, Where } from 'payload'
import { commitTransaction, initTransaction, killTransaction } from 'payload'

import { hasRole } from '../access/roles'
import type { Locale } from '../i18n/config'
import type { Camp, Camper, Registration, User } from '../payload-types'
import { sendOrderPaidEmail } from './emails'
import { totalFee } from './form'

// Sign-ups sent together on one form share an orderCode: the family makes one e-transfer with that
// reference, and organizers mark them all paid in one go. A sign-up sent alone has none, and is
// paid with its own ticket code.

/** The sign-ups sent together with this reference, by child then camp date. */
export async function orderSignups(payload: Payload, orderCode: string, locale: Locale, req?: PayloadRequest) {
  const res = await payload.find({
    collection: 'registrations',
    where: { orderCode: { equals: orderCode } },
    depth: 1,
    pagination: false,
    sort: 'id',
    locale,
    overrideAccess: true,
    req,
  })
  return res.docs
}

/** What is still to be paid: the fees of the sign-ups waiting for payment. Null if a fee isn't set. */
export const amountDue = (regs: Pick<Registration, 'status' | 'fee'>[]) =>
  totalFee(regs.filter((r) => r.status === 'awaiting_payment').map((r) => r.fee))

const load = async (req: PayloadRequest) => {
  const id = Number(req.routeParams?.id)
  const reg = id
    ? await req.payload.findByID({ collection: 'registrations', id, depth: 0, overrideAccess: true, disableErrors: true, req })
    : null
  return reg?.orderCode ? reg.orderCode : null
}

/** GET /api/registrations/:id/order: the sign-ups paid together with this one (organizers). */
export const orderPreview: PayloadHandler = async (req) => {
  if (!hasRole(req.user, 'organizer')) return Response.json({ error: 'Not allowed.' }, { status: 403 })
  const orderCode = await load(req)
  if (!orderCode) return Response.json({ error: 'Not found.' }, { status: 404 })
  const regs = await orderSignups(req.payload, orderCode, req.i18n?.language === 'zh' ? 'zh' : 'en', req)
  return Response.json({
    orderCode,
    due: amountDue(regs),
    waiting: regs.filter((r) => r.status === 'awaiting_payment').length,
    signups: regs.map((r) => ({
      id: r.id,
      child: (r.camper as Camper).fullName ?? '',
      camp: (r.camp as Camp).name,
      fee: r.fee ?? null,
      status: r.status,
    })),
  })
}

/** POST /api/registrations/:id/order-paid: marks every sign-up still waiting in this order paid, and sends the family one email. */
export const markOrderPaid: PayloadHandler = async (req) => {
  if (!hasRole(req.user, 'organizer')) return Response.json({ error: 'Not allowed.' }, { status: 403 })
  const orderCode = await load(req)
  if (!orderCode) return Response.json({ error: 'Not found.' }, { status: 404 })
  const waiting: Where = { and: [{ orderCode: { equals: orderCode } }, { status: { equals: 'awaiting_payment' } }] }

  const started = await initTransaction(req)
  let ids: number[]
  try {
    const due = await req.payload.find({ collection: 'registrations', where: waiting, depth: 0, pagination: false, sort: 'id', overrideAccess: true, req })
    ids = due.docs.map((r) => r.id)
    // Tells the collection's hook not to send one email per sign-up.
    const context = { orderPaid: true }
    for (const id of ids) {
      await req.payload.update({ collection: 'registrations', id, data: { status: 'paid' }, overrideAccess: true, context, req })
    }
    if (started) await commitTransaction(req)
  } catch (err) {
    await killTransaction(req)
    throw err
  }

  if (ids.length) {
    try {
      const [first] = await req.payload.find({ collection: 'registrations', where: { id: { equals: ids[0] } }, depth: 1, overrideAccess: true }).then((r) => r.docs)
      const locale: Locale = first.language === 'zh' ? 'zh' : 'en'
      const regs = (await orderSignups(req.payload, orderCode, locale)).filter((r) => ids.includes(r.id))
      await sendOrderPaidEmail(req.payload, {
        to: (first.guardian as User).email,
        locale,
        orderCode,
        items: regs.map((r) => ({ camperName: (r.camper as Camper).firstName, campName: (r.camp as Camp).name, startDate: (r.camp as Camp).startDate, endDate: (r.camp as Camp).endDate })),
      })
    } catch (err) {
      req.payload.logger.error({ err, msg: `Paid email failed for ${orderCode}` })
    }
  }
  return Response.json({ paid: ids.length })
}
