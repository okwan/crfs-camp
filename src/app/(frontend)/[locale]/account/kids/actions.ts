'use server'

import { revalidatePath } from 'next/cache'
import { getPayload } from 'payload'

import { getCurrentUser } from '@/auth/currentUser'
import config from '@/payload.config'
import type { StarChoices } from '@/star/options'
import { saveProfileLook, type SaveResult } from '@/star/profile'

/** Saves a child's own star (their profile), from My account. */
export async function saveProfile(input: { camperId: number; choices: Partial<StarChoices> }): Promise<SaveResult> {
  const user = await getCurrentUser()
  const payload = await getPayload({ config: await config })
  const res = await saveProfileLook(payload, user, input?.camperId, input?.choices ?? {})
  if (res.ok) revalidatePath('/[locale]/account', 'layout')
  return res
}
