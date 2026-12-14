'use client'

import { RotateCcw, TriangleAlert } from 'lucide-react'
import { Component, Fragment, type ReactNode } from 'react'
import { Button } from '@/components/catalyst/button'
import { EmptyState } from '@/components/ui/empty-state'

/**
 * Catches a failed Convex query (network, a malformed id in a shared link) and shows what
 * happened with a way to retry, instead of taking the page down.
 */
export class LoadErrorBoundary extends Component<
  { children: ReactNode; title?: string; description?: string },
  { error: Error | null; attempt: number }
> {
  state = { error: null as Error | null, attempt: 0 }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  render() {
    if (this.state.error) {
      return (
        <EmptyState
          icon={TriangleAlert}
          title={this.props.title ?? 'We couldn’t load these parts'}
          description={this.props.description ?? 'Check your connection and try again.'}
          action={
            <Button outline onClick={() => this.setState((s) => ({ error: null, attempt: s.attempt + 1 }))}>
              <RotateCcw data-slot="icon" aria-hidden="true" />
              Try again
            </Button>
          }
        />
      )
    }
    return <Fragment key={this.state.attempt}>{this.props.children}</Fragment>
  }
}
