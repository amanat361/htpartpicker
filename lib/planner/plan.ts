/**
 * One call that turns planner inputs into everything the page draws: the
 * room frame, seats, screen, speakers, subs, size advice and projector fit.
 */
import { viewingAngleDeg, type Aspect } from "../build/geometry";
import { parseLayout } from "../catalog/layout";
import {
  ROW_PITCH_FT,
  placeScreen,
  placeSeats,
  placeSpeakers,
  placeSubs,
  roomFrame,
  type RoomFrame,
  type ScreenPlacement,
  type SeatingPlan,
  type SpeakerPlan,
  type SubPlan,
} from "./placement";
import {
  THX_BACK_ROW_DEG,
  displayAdvice,
  projectorFit,
  sizeAdvice,
  throwWindow,
  type DisplayAdvice,
  type ProjectorFit,
  type SizeAdvice,
  type ThrowWindow,
} from "./screen";
import type { PlannerState } from "./state";

export type PlanProjector = { name: string; throwRatioMin: number; throwRatioMax: number; ust?: boolean };

export type Plan = {
  frame: RoomFrame;
  aspect: Aspect;
  seating: SeatingPlan;
  screen: ScreenPlacement;
  size: SizeAdvice;
  display: DisplayAdvice;
  speakers: SpeakerPlan;
  subs: SubPlan;
  throw: ThrowWindow;
  /** The build's projector at the chosen size; null without one or for a TV plan. */
  projector: (ProjectorFit & { name: string }) | null;
  /** Horizontal viewing angle from the back row's center seat (null with one row). */
  backRowDeg: number | null;
  backRowBelowThx: boolean;
};

export function computePlan(s: PlannerState, opts: { aspect?: Aspect; projector?: PlanProjector | null } = {}): Plan {
  const aspect = opts.aspect ?? "16:9";
  const frame = roomFrame(s);
  const seating = placeSeats(frame, s.seatDistanceFt, s.rows, s.seatsPerRow);
  const screen = placeScreen(s.sizeIn, aspect, frame, s.seatDistanceFt);
  const size = sizeAdvice(s.seatDistanceFt, s.sizeIn, aspect);
  const speakers = placeSpeakers(s.layout, frame, seating.main, screen.widthFt);
  const subs = placeSubs(parseLayout(s.layout)?.subs ?? 0, frame);
  const thr = throwWindow(s.sizeIn, frame.depthFt, aspect);
  const projector =
    s.displayType === "projector" && opts.projector
      ? { ...projectorFit(opts.projector, s.sizeIn, frame.depthFt, s.seatDistanceFt, aspect), name: opts.projector.name }
      : null;
  const backRowY = s.seatDistanceFt + (s.rows - 1) * ROW_PITCH_FT;
  const backRowDeg = s.rows > 1 ? viewingAngleDeg(screen.widthFt * 12, backRowY) : null;
  return {
    frame,
    aspect,
    seating,
    screen,
    size,
    display: displayAdvice(s.sizeIn),
    speakers,
    subs,
    throw: thr,
    projector,
    backRowDeg,
    backRowBelowThx: backRowDeg !== null && backRowDeg < THX_BACK_ROW_DEG,
  };
}
