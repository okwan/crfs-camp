/** Sign-ups a family pays for with one e-transfer, as /api/registrations/:id/order sends them. */
export type Order = {
  orderCode: string
  due: number | null
  waiting: number
  signups: { id: number; child: string; camp: string; fee: number | null; status: string }[]
}

export const getOrder = (id: string | number): Promise<Order | null> =>
  fetch(`/api/registrations/${id}/order`, { credentials: 'include' })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null)

export const markOrderPaid = (id: string | number): Promise<boolean> =>
  fetch(`/api/registrations/${id}/order-paid`, { method: 'POST', credentials: 'include' })
    .then((r) => r.ok)
    .catch(() => false)
