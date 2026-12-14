import type React from 'react'

export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col p-2">
      <div className="flex grow items-center justify-center p-6 lg:rounded-xl lg:bg-panel lg:p-10 lg:shadow-card lg:ring-1 lg:ring-border">
        {children}
      </div>
    </main>
  )
}
