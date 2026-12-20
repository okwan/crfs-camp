import type { ServerProps } from 'payload'
import React from 'react'

import { googleEnabled } from '@/auth/google'

import { GoogleButton } from './GoogleButton'

/**
 * "Sign in with Google" above the email and password form on the CMS login page.
 * Organizers who signed up on the site with Google have no password, so this is their way in.
 */
export default function GoogleSignIn({ i18n, searchParams }: ServerProps) {
  if (!googleEnabled()) return null
  const zh = i18n?.language === 'zh'
  const failed = searchParams?.google === 'failed'
  return (
    <div className="crfs-google-login">
      {failed && (
        <p className="crfs-google-login__error" role="alert">
          {zh ? 'Google 登录未完成。请重试，或用邮箱和密码登录。' : 'Google sign-in didn’t finish. Try again, or use your email and password.'}
        </p>
      )}
      <GoogleButton
        href={`/auth/google?next=admin&locale=${zh ? 'zh' : 'en'}`}
        label={zh ? '使用 Google 登录' : 'Sign in with Google'}
      />
      <p className="crfs-google-login__or">
        <span>{zh ? '或' : 'or'}</span>
      </p>
    </div>
  )
}
