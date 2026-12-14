'use client'

/**
 * Wizard state: the answers, which room preset is chosen, and the step.
 * Kept in sessionStorage so leaving for a product page and coming back keeps
 * the answers (every access wrapped: blocked storage just means a fresh start).
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { BUDGET_MAX, BUDGET_MIN, defaultAnswers, ROOM_PRESETS, type RoomPresetKey } from '@/lib/guided/presets'
import type { GuidedAnswers, GuidedRoom } from '@/lib/guided/types'

export const STEPS = ['budget', 'room', 'display', 'layout', 'priorities', 'owned'] as const
export type StepKey = (typeof STEPS)[number]
/** STEPS.length means the results screen. */
export type StepIndex = number

export type RoomChoice = RoomPresetKey | 'build' | 'exact'

export type WizardState = {
  answers: GuidedAnswers
  roomChoice: RoomChoice
  /** Exact dimensions as typed (strings, so a half-typed "1" isn't clamped). */
  exact: Record<'widthFt' | 'lengthFt' | 'heightFt' | 'seatDistanceFt', string>
  step: StepIndex
}

const STORAGE_KEY = 'ht-guided'

function exactFrom(room: GuidedRoom): WizardState['exact'] {
  return {
    widthFt: String(room.widthFt),
    lengthFt: String(room.lengthFt),
    heightFt: String(room.heightFt),
    seatDistanceFt: String(room.seatDistanceFt),
  }
}

export function initialState(): WizardState {
  const answers = defaultAnswers(ROOM_PRESETS.medium.room)
  return { answers, roomChoice: 'medium', exact: exactFrom(answers.room), step: 0 }
}

function isState(x: unknown): x is WizardState {
  if (typeof x !== 'object' || x === null) return false
  const s = x as Partial<WizardState>
  return (
    typeof s.step === 'number' &&
    typeof s.roomChoice === 'string' &&
    typeof s.exact === 'object' &&
    typeof s.answers === 'object' &&
    s.answers !== null &&
    typeof s.answers.budget === 'number' &&
    typeof s.answers.room === 'object' &&
    typeof s.answers.priorities === 'object' &&
    typeof s.answers.owned === 'object'
  )
}

function load(): WizardState | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!isState(parsed)) return null
    parsed.answers.budget = Math.min(Math.max(parsed.answers.budget, BUDGET_MIN), BUDGET_MAX)
    parsed.step = Math.min(Math.max(Math.floor(parsed.step), 0), STEPS.length)
    return parsed
  } catch {
    return null
  }
}

function save(state: WizardState) {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Storage blocked: the answers live for this page view only.
  }
}

/** Parsed exact room, or the problem with it in plain words. */
export function parseExact(exact: WizardState['exact'], base: GuidedRoom): { room: GuidedRoom } | { error: string } {
  const n = (s: string) => Number(s.trim())
  const room = {
    ...base,
    widthFt: n(exact.widthFt),
    lengthFt: n(exact.lengthFt),
    heightFt: n(exact.heightFt),
    seatDistanceFt: n(exact.seatDistanceFt),
  }
  const vals = [room.widthFt, room.lengthFt, room.heightFt, room.seatDistanceFt]
  if (vals.some((v) => !Number.isFinite(v) || v <= 0)) return { error: 'Enter all four sizes in feet.' }
  if (room.widthFt < 6 || room.lengthFt < 6) return { error: 'Rooms start at 6 ft wide and long.' }
  if (vals.some((v) => v > 100)) return { error: 'Keep each size under 100 ft.' }
  if (room.heightFt < 6.5 || room.heightFt > 30) return { error: 'Ceiling height runs 6.5 to 30 ft.' }
  if (room.seatDistanceFt > room.lengthFt) return { error: 'The seat can’t be farther back than the room is long.' }
  if (room.seatDistanceFt < 4) return { error: 'Sit at least 4 ft from the screen.' }
  return { room }
}

export function useWizardState(buildRoom: GuidedRoom | null | undefined) {
  const [state, setState] = useState<WizardState>(initialState)
  const restored = useRef(false)
  const prefilled = useRef(false)

  // Restore after mount so the server render and the first client render match.
  useEffect(() => {
    if (restored.current) return
    restored.current = true
    const saved = load()
    if (saved) {
      prefilled.current = true
      setState(saved)
    }
  }, [])

  // Prefill the room from the current build once it loads (unless restored answers exist).
  useEffect(() => {
    if (prefilled.current || !buildRoom) return
    prefilled.current = true
    // Only while the visitor hasn't touched the room yet.
    setState((s) =>
      s.roomChoice !== 'medium' || s.step > 1
        ? s
        : { ...s, roomChoice: 'build', exact: exactFrom(buildRoom), answers: { ...s.answers, room: buildRoom } }
    )
  }, [buildRoom])

  useEffect(() => {
    if (restored.current) save(state)
  }, [state])

  const update = useCallback((patch: (s: WizardState) => WizardState) => setState(patch), [])
  return [state, update] as const
}
