import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AuthForm, AuthFormSkeleton } from '@/components/account/auth-form'

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to HT Part Picker to see your saved home theater builds.',
}

export default function SignInPage() {
  return (
    <Suspense fallback={<AuthFormSkeleton mode="signin" />}>
      <AuthForm mode="signin" />
    </Suspense>
  )
}
