'use client'

import * as Headless from '@headlessui/react'
import { Check, Monitor, Moon, Sun, type LucideIcon } from 'lucide-react'
import { useLayoutEffect, useSyncExternalStore } from 'react'
import { cn } from '@/lib/ui/cn'
import { Tooltip } from '@/components/ui/tooltip'
import { THEME_COLORS, THEME_STORAGE_KEY as STORAGE_KEY } from './theme-script'

/**
 * Theme: light by default (airy white and slate), dark (deep navy), or follow the system.
 *
 * The preference lives in localStorage under "theme". The resolved theme is written to
 * <html data-theme="light|dark"> by THEME_SCRIPT, which runs in <head> before first paint, so the
 * page never flashes the wrong theme. The CSS tokens in app/globals.css key off data-theme.
 */

export type ThemePreference = 'dark' | 'light' | 'system'

const EVENT = 'ht-themechange'

function readPreference(): ThemePreference {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value === 'dark' || value === 'system' ? value : 'light'
  } catch {
    return 'light'
  }
}

function resolve(pref: ThemePreference): 'dark' | 'light' {
  if (pref === 'system') return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  return pref
}

function apply(pref: ThemePreference) {
  const theme = resolve(pref)
  const root = document.documentElement
  root.setAttribute('data-theme', theme)
  root.style.colorScheme = theme
  setThemeColor(THEME_COLORS[theme])
}

/** Keep the browser bar (<meta name="theme-color">) on the applied theme's background. */
function setThemeColor(color: string) {
  let metas = Array.from(document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]'))
  if (metas.length === 0) {
    const meta = document.createElement('meta')
    meta.name = 'theme-color'
    document.head.appendChild(meta)
    metas = [meta]
  }
  for (const meta of metas) {
    meta.removeAttribute('media')
    meta.content = color
  }
}

export function setThemePreference(pref: ThemePreference) {
  try {
    localStorage.setItem(STORAGE_KEY, pref)
  } catch {
    // Private mode: the choice lasts for this page view only.
  }
  apply(pref)
  window.dispatchEvent(new Event(EVENT))
}

function subscribe(callback: () => void) {
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      apply(readPreference())
      callback()
    }
  }
  const onMedia = () => {
    if (readPreference() === 'system') apply('system')
    callback()
  }
  window.addEventListener(EVENT, callback)
  window.addEventListener('storage', onStorage)
  media.addEventListener('change', onMedia)
  return () => {
    window.removeEventListener(EVENT, callback)
    window.removeEventListener('storage', onStorage)
    media.removeEventListener('change', onMedia)
  }
}

export function useThemePreference(): ThemePreference {
  return useSyncExternalStore(subscribe, readPreference, () => 'light')
}

/**
 * Mount once. Re-applies the stored theme after React's dev-mode remount clears the attribute the
 * inline script set (a no-op in production), and keeps "system" in step with the OS.
 */
export function ThemeSync() {
  useLayoutEffect(() => {
    apply(readPreference())
  }, [])
  useThemePreference()
  return null
}

const OPTIONS: { value: ThemePreference; label: string; icon: LucideIcon }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
]

/** Icon button in the header that opens a small menu: Light, Dark, System. */
export function ThemeMenu({ className }: { className?: string }) {
  const pref = useThemePreference()
  const Current = pref === 'dark' ? Moon : pref === 'system' ? Monitor : Sun
  return (
    <Headless.Menu>
      <Tooltip content="Theme" side="bottom">
        <Headless.MenuButton
          aria-label="Theme"
          className={cn(
            'relative inline-flex size-9 items-center justify-center rounded-lg text-fg-muted transition-colors duration-150',
            'hover:bg-raised hover:text-fg data-open:bg-raised data-open:text-fg',
            'focus:not-data-focus:outline-hidden data-focus:outline-2 data-focus:outline-offset-2 data-focus:outline-accent',
            className
          )}
        >
          <Current aria-hidden="true" className="size-4" strokeWidth={1.75} />
        </Headless.MenuButton>
      </Tooltip>
      <Headless.MenuItems
        transition
        anchor="bottom end"
        className="z-50 w-40 origin-(--anchor) rounded-xl bg-overlay/95 p-1 shadow-pop ring-1 ring-border-strong backdrop-blur-xl transition duration-150 ease-out [--anchor-gap:--spacing(2)] focus:outline-hidden data-closed:scale-[0.97] data-closed:opacity-0 data-leave:duration-100"
      >
        {OPTIONS.map(({ value, label, icon: Icon }) => (
          <Headless.MenuItem key={value}>
            <button
              type="button"
              onClick={() => setThemePreference(value)}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm/6 text-fg data-focus:bg-raised"
            >
              <Icon aria-hidden="true" className="size-4 text-fg-subtle" strokeWidth={1.75} />
              <span className="flex-1 text-left">{label}</span>
              {pref === value && <Check aria-hidden="true" className="size-4 text-accent-ink" />}
            </button>
          </Headless.MenuItem>
        ))}
      </Headless.MenuItems>
    </Headless.Menu>
  )
}

/** Three-way segmented control for the mobile sheet and settings pages. */
export function ThemeSegmented({ className }: { className?: string }) {
  const pref = useThemePreference()
  return (
    <Headless.RadioGroup
      value={pref}
      onChange={(v: ThemePreference) => setThemePreference(v)}
      aria-label="Theme"
      className={cn('grid grid-cols-3 gap-1 rounded-lg bg-bg p-1 ring-1 ring-border ring-inset', className)}
    >
      {OPTIONS.map(({ value, label, icon: Icon }) => (
        <Headless.Radio
          key={value}
          value={value}
          className={cn(
            'flex cursor-default items-center justify-center gap-1.5 rounded-md py-1.5 text-sm font-medium text-fg-muted transition-colors duration-150',
            'data-checked:bg-raised data-checked:text-fg data-checked:shadow-card',
            'focus:not-data-focus:outline-hidden data-focus:outline-2 data-focus:outline-accent'
          )}
        >
          <Icon aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
          {label}
        </Headless.Radio>
      ))}
    </Headless.RadioGroup>
  )
}
