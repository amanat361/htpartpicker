/** Browser half of room.ts: the live room without the site around it. */
import { computePlan } from '../../lib/planner/plan'
import type { PlannerState } from '../../lib/planner/state'
import { layoutRoom, type RoomLine } from '../../lib/room3d/layout'
import { Room, type View } from '../../lib/room3d/room'

export type Shot = { state: PlannerState; lines: RoomLine[]; projector: Parameters<typeof computePlan>[1] extends infer O ? (O extends { projector?: infer P } ? P : never) : never; aspect?: string; view: View; night?: boolean; pick?: string; soundbar?: boolean }

let room: Room | null = null
;(window as unknown as { shot: (s: Shot, w: number, h: number) => Promise<void> }).shot = async (s, w, h) => {
  room?.dispose()
  document.body.innerHTML = '<canvas></canvas>'
  const cv = document.querySelector('canvas')!
  cv.style.cssText = `width:${w}px;height:${h}px;display:block;background:${s.night ? '#0d1220' : '#f0f3f8'}`
  room = new Room(cv, { onPick() {} }, '#4f39f6')
  const plan = computePlan(s.state, { aspect: s.aspect as never, projector: s.projector })
  room.setScene(layoutRoom(plan, s.lines, { displayType: s.state.displayType, sizeIn: s.state.sizeIn, soundbar: s.soundbar }))
  room.setLights(!s.night)
  room.highlight((s.pick as never) ?? null)
  room.resize(w, h)
  room.go(s.view, true)
  await new Promise((r) => setTimeout(r, 250))
}
