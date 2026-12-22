import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AuthForm, AuthFormSkeleton } from '@/components/account/auth-form'

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to HT Part Picker to keep your home theater builds on every device.',
}

export default function SignInPage() {
  return (
    <Suspense fallback={<AuthFormSkeleton />}>
      <AuthForm />
    </Suspense>
  )
}
