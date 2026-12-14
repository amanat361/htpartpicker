import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AuthForm, AuthFormSkeleton } from '@/components/account/auth-form'

export const metadata: Metadata = {
  title: 'Create an account',
  description: 'Create a free HT Part Picker account to keep your home theater builds on every device.',
}

export default function SignUpPage() {
  return (
    <Suspense fallback={<AuthFormSkeleton mode="signup" />}>
      <AuthForm mode="signup" />
    </Suspense>
  )
}
