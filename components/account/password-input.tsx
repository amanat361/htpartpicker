'use client'

import { Eye, EyeOff } from 'lucide-react'
import { forwardRef, useState } from 'react'
import { Input } from '@/components/catalyst/input'
import { Tooltip } from '@/components/ui/tooltip'

/** A Catalyst input with a show/hide toggle inside its right edge. */
export const PasswordInput = forwardRef(function PasswordInput(
  props: Omit<React.ComponentProps<typeof Input>, 'type' | 'ref'>,
  ref: React.ForwardedRef<HTMLInputElement>
) {
  const [visible, setVisible] = useState(false)
  const label = visible ? 'Hide password' : 'Show password'
  return (
    <div className="relative">
      <Input
        ref={ref}
        {...props}
        type={visible ? 'text' : 'password'}
        spellCheck={false}
        autoCapitalize="none"
        className="[&_input]:pr-11 sm:[&_input]:pr-10"
      />
      <span className="absolute inset-y-0 right-1 z-10 flex items-center">
        <Tooltip content={label} side="top" align="end">
          <button
            type="button"
            aria-label={label}
            aria-pressed={visible}
            onClick={() => setVisible((v) => !v)}
            className="inline-flex size-9 items-center justify-center rounded-md text-fg-subtle transition-colors duration-150 hover:text-fg sm:size-8"
          >
            {visible ? (
              <EyeOff aria-hidden="true" className="size-4" strokeWidth={1.75} />
            ) : (
              <Eye aria-hidden="true" className="size-4" strokeWidth={1.75} />
            )}
          </button>
        </Tooltip>
      </span>
    </div>
  )
})
