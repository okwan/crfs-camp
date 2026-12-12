import { NavGroup } from '@payloadcms/ui'
import Link from 'next/link'
import type { ServerProps } from 'payload'
import React from 'react'

import { hasRole } from '@/access/roles'

/** "Help → Organizer guide" at the bottom of the CMS menu. */
export default function GuideNavLink({ user, i18n }: ServerProps) {
  if (!hasRole(user, 'organizer', 'leader')) return null
  const zh = i18n?.language === 'zh'
  return (
    <NavGroup label={zh ? '帮助' : 'Help'}>
      <Link className="nav__link" href="/admin/guide" id="nav-guide">
        <span className="nav__link-label">{zh ? '组织者指南' : 'Organizer guide'}</span>
      </Link>
    </NavGroup>
  )
}
