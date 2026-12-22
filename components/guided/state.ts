'use client'

/**
 * The budget builder's answers. Every one has a default, so a build shows straight away. Kept in
 * sessionStorage so opening a product page and coming back keeps them (blocked storage just means a
 * fresh start). `?budget=` and `?display=` from the homepage win over saved answers.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { BUDGET_MAX, BUDGET_MIN, defaultAnswers, ROOM_PRESETS, type RoomPresetKey } from '@/lib/guided/presets'
import type { GuidedAnswers, GuidedRoom } from '@/lib/guided/types'

export type RoomChoice = RoomPresetKey | 'build' | 'exact'

export type BuilderState = {
  answers: GuidedAnswers
  roomChoice: RoomChoice
  /** Exact dimensions as typed (strings, so a half-typed "1" isn't clamped). */
  exact: Record<'widthFt' | 'lengthFt' | 'heightFt' | 'seatDistanceFt', string>
}

const STORAGE_KEY = 'ht-guided-2'

export function exactFrom(room: GuidedRoom): BuilderState['exact'] {
  return {
    widthFt: String(room.widthFt),
    lengthFt: String(room.lengthFt),
    heightFt: String(room.heightFt),
    seatDistanceFt: String(room.seatDistanceFt),
  }
}

export function initialState(): BuilderState {
  const answers = { ...defaultAnswers(ROOM_PRESETS.medium.room), budget: 6000 }
  return { answers, roomChoice: 'medium', exact: exactFrom(answers.room) }
}

function isState(x: unknown): x is BuilderState {
  if (typeof x !== 'object' || x === null) return false
  const s = x as Partial<BuilderState>
  return (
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

function load(): BuilderState | null {
  try {
    const parsed: unknown = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY) ?? 'null')
    return isState(parsed) ? parsed : null
  } catch {
    return null
  }
}

function save(state: BuilderState) {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Storage blocked: the answers live for this page view only.
  }
}

/** Parsed exact room, or the problem with it in plain words. */
export function parseExact(exact: BuilderState['exact'], base: GuidedRoom): { room: GuidedRoom } | { error: string } {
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

export function useBuilderState(buildRoom: GuidedRoom | null) {
  const [state, setState] = useState<BuilderState>(initialState)
  /** False until saved answers are read, so results aren't computed twice. */
  const [ready, setReady] = useState(false)
  const roomTouched = useRef(false)

  // After mount, so the server render and the first client render match.
  useEffect(() => {
    const saved = load()
    const params = new URLSearchParams(window.location.search)
    const budget = Number(params.get('budget'))
    const display = params.get('display')
    if (saved) roomTouched.current = true
    setState(() => {
      const base = saved ?? initialState()
      return {
        ...base,
        answers: {
          ...base.answers,
          budget: Math.min(Math.max(budget > 0 ? budget : base.answers.budget, BUDGET_MIN), BUDGET_MAX),
          display: display === 'tv' || display === 'projector' ? display : base.answers.display,
        },
      }
    })
    setReady(true)
  }, [])

  // Use the current build's room once it loads, unless the visitor already chose one.
  useEffect(() => {
    if (!ready || roomTouched.current || !buildRoom) return
    roomTouched.current = true
    setState((s) => ({ ...s, roomChoice: 'build', exact: exactFrom(buildRoom), answers: { ...s.answers, room: buildRoom } }))
  }, [ready, buildRoom])

  useEffect(() => {
    if (ready) save(state)
  }, [ready, state])

  const update = useCallback((patch: (s: BuilderState) => BuilderState) => setState(patch), [])
  const touchRoom = useCallback(() => {
    roomTouched.current = true
  }, [])
  return { state, update, ready, touchRoom }
}
