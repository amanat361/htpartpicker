'use client'

import * as Headless from '@headlessui/react'
import { useAuthActions } from '@convex-dev/auth/react'
import { useQuery } from 'convex/react'
import { CircleUserRound, FolderOpen, LogIn, LogOut, ShieldCheck, UserPlus } from 'lucide-react'
import NextLink from 'next/link'
import { useRouter } from 'next/navigation'
import { cn } from '@/lib/ui/cn'
import { Tooltip } from '@/components/ui/tooltip'
import { api } from '@/convex/_generated/api'
import { initialsFor, useViewer, type Viewer } from './use-viewer'

const itemClass =
  'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-sm/6 text-fg data-focus:bg-raised'
const iconClass = 'size-4 shrink-0 text-fg-subtle'

/** Account entries shared by the header menu and the mobile sheet. */
export function accountLinks(viewer: Viewer) {
  const signedIn = viewer.status === 'user'
  return {
    signedIn,
    links: signedIn
      ? [{ label: 'My builds', href: '/account', icon: FolderOpen }]
      : [
          { label: 'Sign in', href: '/signin', icon: LogIn },
          { label: 'Create account', href: '/signup', icon: UserPlus },
          { label: 'My builds', href: '/account', icon: FolderOpen },
        ],
  }
}

export function useSignOut() {
  const { signOut } = useAuthActions()
  const router = useRouter()
  return async () => {
    await signOut()
    router.push('/')
    router.refresh()
  }
}

export function AccountMenu() {
  const viewer = useViewer()
  const signOut = useSignOut()
  const { signedIn, links } = accountLinks(viewer)
  const isAdmin = useQuery(api.admin.isAdmin, signedIn ? {} : 'skip') === true
  const name = viewer.status === 'user' ? viewer.name : null
  const email = viewer.status === 'user' ? viewer.email : null

  return (
    <Headless.Menu>
      <Tooltip content={signedIn ? 'Account' : 'Sign in'} side="bottom">
        <Headless.MenuButton
          aria-label="Account"
          className={cn(
            'relative inline-flex size-9 items-center justify-center rounded-lg text-fg-muted transition-colors duration-150',
            'hover:bg-raised hover:text-fg data-open:bg-raised data-open:text-fg',
            'focus:not-data-focus:outline-hidden data-focus:outline-2 data-focus:outline-offset-2 data-focus:outline-accent'
          )}
        >
          {signedIn ? (
            <span className="inline-flex size-7 items-center justify-center rounded-full bg-raised text-[11px] font-semibold text-fg ring-1 ring-border-strong">
              {initialsFor(name, email)}
            </span>
          ) : (
            <CircleUserRound aria-hidden="true" className="size-[18px]" strokeWidth={1.75} />
          )}
        </Headless.MenuButton>
      </Tooltip>
      <Headless.MenuItems
        transition
        anchor="bottom end"
        className="z-50 w-60 origin-(--anchor) rounded-xl bg-overlay/95 p-1 shadow-pop ring-1 ring-border-strong backdrop-blur-xl transition duration-150 ease-out [--anchor-gap:--spacing(2)] focus:outline-hidden data-closed:scale-[0.97] data-closed:opacity-0 data-leave:duration-100"
      >
        <div className="px-2.5 pt-2 pb-2.5">
          {signedIn ? (
            <>
              <p className="truncate text-sm font-medium text-fg">{name ?? email ?? 'Signed in'}</p>
              {name && email && <p className="truncate text-xs text-fg-subtle">{email}</p>}
            </>
          ) : (
            <>
              <p className="text-sm font-medium text-fg">Sign up to keep your builds</p>
              <p className="mt-0.5 text-xs/[1.1rem] text-fg-subtle">
                {viewer.status === 'anonymous'
                  ? 'Builds without an account stay on this browser and are lost after 90 days away. Sign up to keep them, use them on any device, publish and vote.'
                  : 'Create an account to save builds across devices, publish and vote.'}
              </p>
            </>
          )}
        </div>
        <Headless.MenuSeparator className="mx-1 my-1 h-px bg-border" />
        {links.map(({ label, href, icon: Icon }) => (
          <Headless.MenuItem key={href}>
            <NextLink href={href} className={itemClass}>
              <Icon aria-hidden="true" className={iconClass} strokeWidth={1.75} />
              {label}
            </NextLink>
          </Headless.MenuItem>
        ))}
        {isAdmin && (
          <Headless.MenuItem>
            <NextLink href="/admin" className={itemClass}>
              <ShieldCheck aria-hidden="true" className={iconClass} strokeWidth={1.75} />
              Catalog admin
            </NextLink>
          </Headless.MenuItem>
        )}
        {signedIn && (
          <Headless.MenuItem>
            <button type="button" onClick={() => void signOut()} className={itemClass}>
              <LogOut aria-hidden="true" className={iconClass} strokeWidth={1.75} />
              Sign out
            </button>
          </Headless.MenuItem>
        )}
      </Headless.MenuItems>
    </Headless.Menu>
  )
}
