/**
 * The guided builder's recommender. Pure TypeScript: give it the catalog and
 * the wizard's answers, get three complete builds back.
 *
 * How it works, per option (Best value 80%, Balanced 100%, Stretch 115%):
 * 1. Resolve the display type and the layout (recommend, or the visitor's
 *    pick), then walk down a layout ladder if a layout can't be built.
 * 2. Build candidate "picks" per group: the display (a TV, or a projector and
 *    a screen that suit the room), the electronics (a receiver, plus an
 *    amplifier when it is short of channels; or a soundbar), a speaker package
 *    (fronts, center, surrounds, rears and heights, from one series where the
 *    catalog has it), the subwoofers and a source. Candidates are pre-filtered
 *    by the room, the layout and the priorities.
 *    Fronts with up-firing drivers in their tops count toward the heights, so
 *    those packages buy only the height speakers still missing.
 * 3. Score with diminishing returns per group: weight x ln(cost) plus spec
 *    bonuses (room correction, size for the seat, timbre matching...). With
 *    log utility the best spend per group is proportional to its weight, so
 *    the weights are the budget split.
 * 4. Choose greedily against that split, then improve with single and paired
 *    swaps until no swap raises the score within the budget. Every accepted
 *    build must have zero compat errors (evaluateBuild); warnings cost score.
 */
import { lineCost } from "../build/cost";
import {
  diagonalFromWidth,
  footLamberts,
  maxDisplayWidthIn,
  screenHeightFromDiagonal,
  screenWidthFromDiagonal,
  throwDistanceRange,
  viewingAngleDeg,
} from "../build/geometry";
import { hasBuiltInHeight, neededSlotQty, parseLayout, speakerSlotQty, type ParsedLayout } from "../catalog/layout";
import { SLOTS, type Category, type Slot } from "../catalog/types";
import { evaluateBuild, isCompleteness } from "../compat";
import { bool, list, num, str } from "../compat/context";
import type { BuildLine, Issue } from "../compat/types";
import { explainLine, roomCorrectionScore } from "./explain";
import {
  PLAN_SHARES,
  SOUNDBAR,
  fitLayoutToRoom,
  layoutCandidates,
  layoutSize,
  recommendLayout,
  resolveDisplay,
  roomArea,
} from "./presets";
import type { GuidedAnswers, GuidedProduct, GuidedResult, PlanLine, PlanOption, Priorities } from "./types";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type GroupKey = "display" | "audio" | "speakers" | "subs" | "source";

type RawLine<P> = { slot: Slot; qty: number; product: P };

type Pick<P> = {
  lines: RawLine<P>[];
  cost: number;
  /** weight x ln(1 + cost) + bonus, set when the group is built. */
  util: number;
};

type Group<P> = { key: GroupKey; weight: number; candidates: Pick<P>[] };

type Plan<P> = { layout: string; picks: Pick<P>[]; total: number; issues: Issue[]; score: number };

type Env<P extends GuidedProduct> = {
  answers: GuidedAnswers;
  byCategory: Map<Category, P[]>;
  owned: Set<string>;
  ownedDisplay: P | null;
  ownedReceiver: P | null;
};

/** The search never spends past its target (the Stretch option's target is already 115%). */
const CAP = 1;
/** Score lost per open warning and note. */
const WARNING_COST = 0.35;
const NOTE_COST = 0.03;
const MAX_ITERATIONS = 120;

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

export function recommend<P extends GuidedProduct>(catalog: readonly P[], answers: GuidedAnswers): GuidedResult<P> {
  const env = makeEnv(catalog, answers);
  const options: PlanOption<P>[] = [];
  let floor: number | null = null;
  for (const s of PLAN_SHARES) {
    const target = Math.round(answers.budget * s.share);
    const result = planForTarget(env, target);
    if (!result) continue;
    const { plan, displayKind, notes } = result;
    if (plan.total > target * 1.03) {
      floor ??= planForTarget(env, 0)?.plan.total ?? null;
    }
    options.push(toOption(env, plan, displayKind, notes, { ...s, target }));
  }
  explainLayoutSteps(options);
  return { options, floor: floor !== null && options.some((o) => o.total > o.target * 1.03) ? floor : null };
}

/**
 * The three options share a layout where the budget allows. When one steps
 * down (or up) from the Balanced plan's layout, its card says so, unless a
 * note already explains the layout.
 */
function explainLayoutSteps(options: PlanOption<GuidedProduct>[]): void {
  const balanced = options.find((o) => o.key === "balanced");
  if (!balanced) return;
  for (const o of options) {
    if (o === balanced || o.layout === balanced.layout) continue;
    if (o.notes.some((n) => n.includes(layoutName(o.layout)))) continue;
    const smaller = layoutSize(o.layout) < layoutSize(balanced.layout);
    o.notes.push(
      smaller
        ? `Uses ${layoutName(o.layout)} instead of Balanced's ${layoutName(balanced.layout)} to fit this budget.`
        : `Uses ${layoutName(o.layout)} instead of Balanced's ${layoutName(balanced.layout)}: the extra budget covers the bigger layout.`,
    );
  }
}

function makeEnv<P extends GuidedProduct>(catalog: readonly P[], answers: GuidedAnswers): Env<P> {
  const ids = [answers.owned.displayId, answers.owned.receiverId].filter((x): x is string => !!x);
  const owned = new Set(ids);
  const byCategory = new Map<Category, P[]>();
  let ownedDisplay: P | null = null;
  let ownedReceiver: P | null = null;
  for (const p of catalog) {
    if (p._id === answers.owned.displayId && (p.category === "tv" || p.category === "projector")) ownedDisplay = p;
    if (p._id === answers.owned.receiverId && p.category === "receiver") ownedReceiver = p;
    if (p.hidden === true || price(p) === null) continue;
    const list = byCategory.get(p.category) ?? [];
    list.push(p);
    byCategory.set(p.category, list);
  }
  if (!ownedDisplay) owned.delete(answers.owned.displayId ?? "");
  if (!ownedReceiver) owned.delete(answers.owned.receiverId ?? "");
  return { answers, byCategory, owned, ownedDisplay, ownedReceiver };
}

function price(p: GuidedProduct): number | null {
  const v = p.bestPrice ?? p.msrp;
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null;
}

// ---------------------------------------------------------------------------
// One target: layouts, groups, search
// ---------------------------------------------------------------------------

function planForTarget<P extends GuidedProduct>(
  env: Env<P>,
  target: number,
): { plan: Plan<P>; displayKind: "tv" | "projector"; notes: string[] } | null {
  const { answers } = env;
  const { room, priorities } = answers;
  const displayKind: "tv" | "projector" = env.ownedDisplay
    ? env.ownedDisplay.category === "projector"
      ? "projector"
      : "tv"
    : resolveDisplay(answers.display, answers.budget, room, priorities);

  const explicit = answers.layout !== "recommend";
  let preferred = explicit ? answers.layout : recommendLayout(target, room, priorities);
  // A receiver the visitor keeps wants speakers: start at 5.1 rather than a soundbar.
  if (!explicit && env.ownedReceiver && preferred === SOUNDBAR) preferred = fitLayoutToRoom("5.1", room);
  let ladder = layoutCandidates(explicit ? answers.layout : preferred);
  if (!explicit) ladder = ladder.map((l) => fitLayoutToRoom(l, room)).filter((l, i, a) => a.indexOf(l) === i);
  // A receiver the visitor keeps rules out the soundbar setup, unless they asked for one.
  if (env.ownedReceiver && !(explicit && answers.layout === SOUNDBAR)) ladder = ladder.filter((l) => l !== SOUNDBAR);
  if (ladder.length === 0) return null;

  let best: Plan<P> | null = null;
  /** The first plan that fits the budget but spends it lopsidedly, kept in case nothing smaller does better. */
  let lopsided: Plan<P> | null = null;
  let firstLopsided: string | null = null;
  for (const layout of ladder) {
    const groups = buildGroups(env, layout, displayKind, target);
    if (!groups) continue;
    const plan = search(env, groups, layout, target);
    if (!plan) continue;
    if (best === null || plan.total < best.total) best = plan;
    // Accept the first layout that fits the budget and leaves money for the
    // speakers; otherwise keep stepping down.
    if (plan.total <= target * 1.03) {
      // Never trade a speaker layout for a soundbar just for balance.
      if (lopsided && layout === SOUNDBAR) break;
      if (isLopsided(env, plan, target)) {
        lopsided ??= plan;
        firstLopsided ??= layout;
        continue;
      }
      best = plan;
      lopsided = null;
      break;
    }
  }
  // Every smaller layout was over budget too: the lopsided plan is still the best on offer.
  if (lopsided) best = lopsided;
  if (!best) return null;
  /** The layout asked for fits the budget but would starve the speakers. */
  const thin = explicit && best.layout !== answers.layout && firstLopsided === answers.layout;

  const notes: string[] = [];
  if (explicit && best.layout !== answers.layout) {
    const parsed = parseLayout(answers.layout);
    const receiverShort = env.ownedReceiver && parsed && receiverPicks(env, parsed).length === 0;
    notes.push(
      receiverShort
        ? `The ${env.ownedReceiver!.name} can't run ${answers.layout}, so this plan uses ${layoutName(best.layout)}.`
        : thin
          ? `${layoutName(answers.layout)} would leave too little for the speakers at this budget, so this plan uses ${layoutName(best.layout)}.`
          : `${layoutName(answers.layout)} doesn't fit this budget, so this plan uses ${layoutName(best.layout)}.`,
    );
  }
  if (env.ownedReceiver && best.layout === SOUNDBAR) {
    notes.push(`A soundbar setup doesn't use the ${env.ownedReceiver.name}, so it's left out.`);
  }
  return { plan: best, displayKind, notes };
}

/**
 * More channels than the budget can feed well: the receiver and amplifier
 * take over MAX_ELECTRONICS_SHARE of the target, or the speakers average
 * under MIN_SPEAKER_EACH a speaker. A smaller layout with better speakers
 * sounds better (9.1.6 on $115 bookshelves and $99 modules, driven by a
 * $3,570 processor plus an amp, loses to 7.1.4 on real speakers).
 */
const MAX_ELECTRONICS_SHARE = 0.4;
const MIN_SPEAKER_EACH = 100;
const SPEAKER_SLOTS = new Set<Slot>(["front", "center", "surround", "rear", "height"]);

function isLopsided<P extends GuidedProduct>(env: Env<P>, plan: Plan<P>, target: number): boolean {
  if (plan.layout === SOUNDBAR || target <= 0) return false;
  let electronics = 0;
  let speakers = 0;
  let count = 0;
  for (const l of plan.picks.flatMap((p) => p.lines)) {
    const cost = env.owned.has(l.product._id) ? 0 : (lineCost(l) ?? 0);
    if (l.slot === "receiver" || l.slot === "amplifier") electronics += cost;
    if (SPEAKER_SLOTS.has(l.slot)) {
      speakers += cost;
      count += l.qty;
    }
  }
  return electronics > target * MAX_ELECTRONICS_SHARE || (count > 0 && speakers / count < MIN_SPEAKER_EACH);
}

function layoutName(layout: string): string {
  return layout === SOUNDBAR ? "A soundbar setup" : layout;
}

// ---------------------------------------------------------------------------
// Groups and candidates
// ---------------------------------------------------------------------------

function buildGroups<P extends GuidedProduct>(
  env: Env<P>,
  layout: string,
  displayKind: "tv" | "projector",
  target: number,
): Group<P>[] | null {
  const { priorities } = env.answers;
  const soundbar = layout === SOUNDBAR;
  const parsed = soundbar ? null : parseLayout(layout);
  if (!soundbar && !parsed) return null;

  const w = weights(displayKind, parsed, priorities);
  const groups: Group<P>[] = [];

  const display = displayKind === "tv" ? tvPicks(env) : projectorPicks(env);
  if (display.length === 0) return null;
  groups.push(group(env, "display", w.display, display));

  if (soundbar) {
    const bars = soundbarPicks(env);
    if (bars.length === 0) return null;
    groups.push(group(env, "audio", w.soundbar, bars));
  } else {
    const audio = receiverPicks(env, parsed!);
    if (audio.length === 0) return null;
    groups.push(group(env, "audio", w.audio, audio));
    const speakers = speakerPicks(env, parsed!);
    if (speakers.length === 0) return null;
    groups.push(group(env, "speakers", w.speakers, speakers));
    if (parsed!.subs > 0) {
      const subs = subPicks(env, parsed!.subs);
      if (subs.length === 0) return null;
      groups.push(group(env, "subs", w.subs, subs));
    }
  }
  if (target >= 3000) {
    const sources = sourcePicks(env, target);
    if (sources.length > 0) groups.push(group(env, "source", w.source, sources));
  }
  return groups;
}

/** The budget split: the best spend per group is proportional to these. */
function weights(displayKind: "tv" | "projector", parsed: ParsedLayout | null, pr: Priorities) {
  const speakerScale = parsed ? Math.sqrt((parsed.bed + parsed.heights) / 5) : 1;
  const w = {
    display: displayKind === "projector" ? 0.36 : 0.3,
    audio: 0.15,
    soundbar: 0.4,
    speakers: 0.3 * speakerScale,
    subs: 0.13 * (parsed ? Math.sqrt(parsed.subs) : 1),
    source: 0.02,
  };
  if (parsed === null) w.display = displayKind === "projector" ? 0.6 : 0.55;
  if (pr.movies) {
    w.display *= 1.1;
    w.subs *= 1.2;
  }
  if (pr.gaming) w.display *= 1.15;
  if (pr.music) {
    w.speakers *= 1.3;
    w.subs *= 0.85;
  }
  return w;
}

function group<P extends GuidedProduct>(env: Env<P>, key: GroupKey, weight: number, picks: { lines: RawLine<P>[]; bonus: number }[]): Group<P> {
  const candidates: Pick<P>[] = [];
  const seen = new Set<string>();
  for (const p of picks) {
    const id = p.lines.map((l) => `${l.slot}:${l.product._id}:${l.qty}`).join("|");
    if (seen.has(id)) continue;
    seen.add(id);
    const cost = costOf(env, p.lines);
    if (!Number.isFinite(cost)) continue;
    candidates.push({ lines: p.lines, cost, util: spendUtil(env, weight, p.lines, cost) + p.bonus });
  }
  return { key, weight, candidates };
}

/**
 * Diminishing returns on spend. A projector and its screen split the display's
 * weight 80/20, so a flagship projector doesn't land on a bargain screen.
 */
function spendUtil<P extends GuidedProduct>(env: Env<P>, weight: number, lines: readonly RawLine<P>[], cost: number): number {
  // An amplifier earns its place by watts, not by price: score the receiver's spend only.
  const amp = lines.find((l) => l.slot === "amplifier");
  if (amp) return weight * Math.log1p(cost - costOf(env, [amp]));
  const screen = lines.find((l) => l.slot === "screen");
  if (!screen) return weight * Math.log1p(cost);
  const screenCost = costOf(env, [screen]);
  return weight * (0.8 * Math.log1p(cost - screenCost) + 0.2 * Math.log1p(screenCost));
}

function costOf<P extends GuidedProduct>(env: Env<P>, lines: readonly RawLine<P>[]): number {
  let total = 0;
  for (const l of lines) {
    if (env.owned.has(l.product._id)) continue;
    const c = lineCost(l);
    if (c === null) return Infinity;
    total += c;
  }
  return Math.round(total * 100) / 100;
}

const products = <P extends GuidedProduct>(env: Env<P>, c: Category): P[] => env.byCategory.get(c) ?? [];

/** Small nudge away from MSRP-only prices: street prices are what people pay. */
function priceTrust(p: GuidedProduct): number {
  return p.priceCount === 0 ? -0.04 : 0;
}

/** Size for the seat: rewards closing in on THX's 40 degrees, penalizes past 50. */
function sizeScore(widthIn: number, seatFt: number): number {
  const a = viewingAngleDeg(widthIn, seatFt);
  let s = 0.6 * Math.min(Math.max((a - 20) / 20, 0), 1);
  if (a > 50) s -= 0.05 * (a - 50);
  return s;
}

// --- Display ---------------------------------------------------------------

function tvOk(p: GuidedProduct, pr: Priorities): boolean {
  if (str(p, "resolution") === "1080p") return false;
  if (pr.gaming && !((num(p, "refreshHz") ?? 0) >= 120 && (num(p, "hdmi21Ports") ?? 0) >= 1)) return false;
  return true;
}

function tvPicks<P extends GuidedProduct>(env: Env<P>) {
  const { room, priorities: pr } = env.answers;
  const wallIn = room.widthFt * 12;
  const pool = env.ownedDisplay ? [env.ownedDisplay] : products(env, "tv").filter((p) => tvOk(p, pr));
  const out: { lines: RawLine<P>[]; bonus: number }[] = [];
  for (const p of pool) {
    const size = num(p, "sizeIn");
    if (size === null) continue;
    const width = num(p, "widthIn") ?? screenWidthFromDiagonal(size);
    // Leave room for the front speakers either side.
    if (!env.ownedDisplay && width > maxDisplayWidthIn(wallIn)) continue;
    const panel = str(p, "panel");
    const oled = panel === "OLED" || panel === "QD-OLED";
    let bonus = sizeScore(width, room.seatDistanceFt) + priceTrust(p);
    if (oled) bonus += pr.movies ? 0.15 : 0.05;
    if (pr.movies && list(p, "hdr")?.includes("Dolby Vision")) bonus += 0.04;
    if (pr.gaming && bool(p, "vrr") === true) bonus += 0.05;
    if (pr.gaming) bonus += 0.03 * Math.min(num(p, "hdmi21Ports") ?? 0, 4);
    out.push({ lines: [{ slot: "display", qty: 1, product: p }], bonus });
  }
  return out;
}

function projectorOk(p: GuidedProduct, pr: Priorities): boolean {
  if (num(p, "throwRatioMin") === null || num(p, "lumens") === null || bool(p, "ust") === null) return false;
  if (pr.gaming && !(bool(p, "hdmi21") === true && (num(p, "refreshHz") ?? 0) >= 120)) return false;
  return true;
}

function projectorPicks<P extends GuidedProduct>(env: Env<P>) {
  const { room, priorities: pr } = env.answers;
  const wallIn = room.widthFt * 12;
  const ceilingIn = room.heightFt * 12;
  const projectors = env.ownedDisplay ? [env.ownedDisplay] : products(env, "projector").filter((p) => projectorOk(p, pr));
  const screens = products(env, "screen").filter((s) => str(s, "type") !== "Portable" && str(s, "aspect") === "16:9" && num(s, "diagonalIn") !== null);
  const out: { lines: RawLine<P>[]; bonus: number }[] = [];
  for (const p of projectors) {
    const ust = bool(p, "ust") === true;
    const tMin = num(p, "throwRatioMin");
    const tMax = num(p, "throwRatioMax") ?? tMin;
    const lumens = num(p, "lumens");
    if (tMin === null || tMax === null || lumens === null) continue;
    const maxImage = num(p, "maxImageIn");
    for (const s of screens) {
      const material = str(s, "material");
      if (ust ? bool(s, "ustCompatible") !== true : material === "CLR/UST ALR") continue;
      const diag = num(s, "diagonalIn")!;
      if (maxImage !== null && diag > maxImage) continue;
      const width = num(s, "widthIn") ?? screenWidthFromDiagonal(diag);
      const height = num(s, "heightIn") ?? screenHeightFromDiagonal(diag);
      // Speakers beside the screen, the bottom edge 18 in off the floor and 4 in under the ceiling.
      if (width > maxDisplayWidthIn(wallIn) || height > ceilingIn - 22) continue;
      if (!ust && throwDistanceRange({ throwRatioMin: tMin, throwRatioMax: tMax }, diag).minFt > room.lengthFt - 2) continue;
      const gain = num(s, "gain") ?? 1;
      const fl = footLamberts(lumens * 0.7, diagonalFromWidth(width), "16:9", gain);
      if (fl < 12) continue;
      const angle = viewingAngleDeg(width, room.seatDistanceFt);
      if (angle > 54) continue;
      let bonus = sizeScore(width, room.seatDistanceFt) + priceTrust(p) + priceTrust(s);
      if (fl >= 16) bonus += 0.08;
      if (pr.movies && str(p, "nativeResolution") === "4K") bonus += bool(p, "pixelShift4K") === true ? 0.05 : 0.1;
      if (pr.tidy && ust) bonus += 0.1;
      const light = str(p, "lightSource");
      if (light === "Laser" || light === "LED") bonus += 0.05;
      out.push({
        lines: [
          { slot: "display", qty: 1, product: p },
          { slot: "screen", qty: 1, product: s },
        ],
        bonus,
      });
    }
  }
  return out;
}

// --- Electronics -----------------------------------------------------------

function receiverPicks<P extends GuidedProduct>(env: Env<P>, layout: ParsedLayout) {
  const { priorities: pr } = env.answers;
  const need = layout.bed + layout.heights;
  const pool = env.ownedReceiver ? [env.ownedReceiver] : products(env, "receiver");
  const amps = products(env, "amplifier").filter((a) => (num(a, "channels") ?? 0) > 0);
  const out: { lines: RawLine<P>[]; bonus: number }[] = [];
  for (const r of pool) {
    if (layout.heights > 0 && bool(r, "atmos") !== true) continue;
    const processor = str(r, "kind") === "Processor";
    const internal = processor ? 0 : (num(r, "amplifiedChannels") ?? 0);
    const processing = num(r, "processingChannels") ?? (processor ? null : internal);
    if (processing === null || processing < need) continue;
    const h21 = num(r, "hdmi21Inputs");
    if (pr.gaming && !env.ownedReceiver && !((h21 ?? 0) >= 1)) continue;

    let bonus = roomCorrectionScore(str(r, "roomCorrection")) + priceTrust(r);
    if (pr.gaming && (h21 ?? 0) >= 2) bonus += 0.05;
    for (const key of ["minImpedanceOhms", "hdmi21Inputs", "preOuts", "subOutputs"]) if (r.specs[key] == null) bonus -= 0.03;
    if (!processor && num(r, "wattsPerChannel") === null) bonus -= 0.03;
    if ((num(r, "subOutputs") ?? 0) >= layout.subs && layout.subs > 1) bonus += 0.03;

    const self: RawLine<P> = { slot: "receiver", qty: 1, product: r };
    if (!processor && internal >= need) out.push({ lines: [self], bonus });
    if (internal < need && (processor || bool(r, "preOuts") === true)) {
      for (const a of amps) {
        const ch = num(a, "channels")!;
        const qty = Math.ceil((need - internal) / ch);
        if (qty > SLOTS.amplifier.maxQty) continue;
        const w8 = num(a, "wattsPerChannel8") ?? 0;
        const ampBonus = (w8 >= 150 ? 0.05 : 0) + (w8 >= 200 ? 0.03 : 0) - 0.05 * qty + priceTrust(a);
        out.push({ lines: [self, { slot: "amplifier", qty, product: a }], bonus: bonus + ampBonus });
      }
    }
  }
  return out;
}

function soundbarPicks<P extends GuidedProduct>(env: Env<P>) {
  const { priorities: pr } = env.answers;
  return products(env, "soundbar").map((p) => {
    let bonus = priceTrust(p);
    if (bool(p, "atmos") === true) bonus += 0.1;
    if (bool(p, "subIncluded") === true) bonus += pr.movies ? 0.3 : 0.2;
    if (bool(p, "rearsIncluded") === true) bonus += pr.movies ? 0.12 : 0.05;
    if (bool(p, "roomCorrection") === true) bonus += 0.04;
    if (bool(p, "earc") === true) bonus += 0.03;
    return { lines: [{ slot: "soundbar" as Slot, qty: 1, product: p }], bonus };
  });
}

// --- Speakers --------------------------------------------------------------

const roleOf = (p: GuidedProduct) => str(p, "role");

/** Up to `n` products from `pool`, spread by price: the cheapest, the dearest and the ones between. */
function spread<P extends GuidedProduct>(pool: P[], n: number): P[] {
  const sorted = [...pool].sort((a, b) => (price(a) ?? 0) - (price(b) ?? 0));
  if (sorted.length <= n) return sorted;
  const out: P[] = [];
  for (let i = 0; i < n; i++) out.push(sorted[Math.round((i * (sorted.length - 1)) / (n - 1))]!);
  return [...new Set(out)];
}

/** Options for a supporting slot: the front's own series first, then its brand, then anything. */
function matched<P extends GuidedProduct>(
  front: P,
  pool: P[],
  n: number,
  bonus: { family: number; brand: number },
): { product: P; bonus: number }[] {
  const fam = pool.filter((p) => front.family && p.family === front.family);
  if (fam.length > 0) return spread(fam, n).map((product) => ({ product, bonus: bonus.family }));
  const brand = pool.filter((p) => p.brand === front.brand);
  if (brand.length > 0) return spread(brand, Math.min(n, 2)).map((product) => ({ product, bonus: bonus.brand }));
  return spread(pool, n).map((product) => ({ product, bonus: 0 }));
}

type Opt<P> = { product: P; bonus: number } | null;

function speakerPicks<P extends GuidedProduct>(env: Env<P>, layout: ParsedLayout) {
  const { room, priorities: pr } = env.answers;
  const need = speakerSlotQty(layout);
  const qty = (slot: "front" | "center" | "surround" | "rear" | "height") => Math.min(need[slot], SLOTS[slot].maxQty);
  const all = products(env, "speaker").filter((p) => roleOf(p) !== "satellite-pack" && num(p, "impedanceOhms") !== null);
  const by = (...roles: string[]) => all.filter((p) => roles.includes(roleOf(p) ?? ""));
  // Up-firing drivers need a ceiling within reach, whether they're modules or built into a tower.
  const tooTall = room.heightFt > 14;
  const fronts = by("tower", "bookshelf").filter((p) => !(tooTall && layout.heights > 0 && hasBuiltInHeight(p)));
  const centers = by("center");
  const sidePool = pr.tidy ? by("surround", "bookshelf", "in-wall", "in-ceiling") : by("surround", "bookshelf");
  const heightPool = by("height", "atmos-module", "in-ceiling").filter((p) => !(roleOf(p) === "atmos-module" && tooTall));
  const small = roomArea(room) < 170;

  const out: { lines: RawLine<P>[]; bonus: number }[] = [];
  for (const f of fronts) {
    let base = priceTrust(f);
    if (roleOf(f) === "tower") base += pr.music ? 0.25 : small ? 0 : 0.06;
    const centerOpts: Opt<P>[] = qty("center") > 0 ? matched(f, centers, 3, { family: 0.3, brand: 0.12 }) : [null];
    const sideOpts: Opt<P>[] = qty("surround") > 0 ? matched(f, sidePool, 3, { family: 0.15, brand: 0.05 }) : [null];
    if (pr.tidy && qty("surround") > 0) {
      const hidden = sidePool.filter((p) => roleOf(p) === "in-wall" || roleOf(p) === "in-ceiling");
      for (const o of matched(f, hidden, 2, { family: 0.15, brand: 0.05 })) sideOpts.push(o);
    }
    const heightOpts: Opt<P>[] = qty("height") > 0 ? matched(f, heightPool, 3, { family: 0.12, brand: 0.05 }) : [null];
    if (pr.tidy && qty("height") > 0) {
      for (const o of matched(f, heightPool.filter((p) => roleOf(p) === "in-ceiling"), 2, { family: 0.12, brand: 0.05 })) heightOpts.push(o);
    }
    for (const c of centerOpts) {
      for (const s of sideOpts) {
        const ear: RawLine<P>[] = [{ slot: "front", qty: 2, product: f }];
        let earBonus = base;
        if (c) {
          ear.push({ slot: "center", qty: qty("center"), product: c.product });
          earBonus += c.bonus + priceTrust(c.product);
        }
        if (s) {
          ear.push({ slot: "surround", qty: qty("surround"), product: s.product });
          if (qty("rear") > 0) ear.push({ slot: "rear", qty: qty("rear"), product: s.product });
          earBonus += s.bonus + priceTrust(s.product);
          const role = roleOf(s.product);
          if (pr.tidy && (role === "in-wall" || role === "in-ceiling")) earBonus += 0.12;
        }
        // Buy only the heights the ear-level speakers don't already carry.
        const heightQty = Math.min(neededSlotQty(layout, ear).height, SLOTS.height.maxQty);
        for (const h of heightQty > 0 ? heightOpts : [null]) {
          const lines = [...ear];
          let bonus = earBonus;
          if (h) {
            lines.push({ slot: "height", qty: heightQty, product: h.product });
            bonus += h.bonus + priceTrust(h.product);
            if (pr.tidy && roleOf(h.product) === "in-ceiling") bonus += 0.12;
          }
          out.push({ lines, bonus });
        }
      }
    }
  }
  return out;
}

// --- Subwoofers and sources ------------------------------------------------

function subPicks<P extends GuidedProduct>(env: Env<P>, count: number) {
  const { room, priorities: pr } = env.answers;
  const area = roomArea(room);
  return products(env, "subwoofer").map((p) => {
    const d = num(p, "driverIn") ?? 10;
    const rms = num(p, "ampWattsRms") ?? 0;
    let bonus = priceTrust(p);
    if (pr.movies && d >= 12) bonus += 0.08;
    if (pr.movies && rms >= 500) bonus += 0.05;
    if (pr.music && str(p, "enclosure") === "Sealed") bonus += 0.08;
    if (area > 300 && d >= 15) bonus += 0.05;
    if (area < 170 && d >= 15) bonus -= 0.05;
    return { lines: [{ slot: "subwoofer" as Slot, qty: count, product: p }], bonus };
  });
}

function sourcePicks<P extends GuidedProduct>(env: Env<P>, target: number) {
  const { priorities: pr } = env.answers;
  const disc = pr.movies && target >= 6000;
  const pool = products(env, "source").filter((p) =>
    disc ? str(p, "kind") === "Disc Player" && bool(p, "uhdBluray") === true : str(p, "kind") === "Streamer" && str(p, "maxResolution") !== "1080p",
  );
  return pool.map((p) => {
    let bonus = priceTrust(p);
    if (list(p, "hdr")?.includes("Dolby Vision")) bonus += 0.05;
    if (bool(p, "atmos") === true) bonus += 0.05;
    return { lines: [{ slot: "source" as Slot, qty: 1, product: p }], bonus };
  });
}

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------

type Eval = { errors: number; penalty: number; issues: Issue[] };

function evaluate<P extends GuidedProduct>(env: Env<P>, layout: string, picks: readonly (Pick<P> | null)[]): Eval {
  const lines: BuildLine[] = [];
  for (const p of picks) if (p) for (const l of p.lines) lines.push(l);
  const issues = evaluateBuild({ layout, lines, room: env.answers.room });
  let errors = 0;
  let penalty = 0;
  for (const i of issues) {
    if (i.severity === "error") errors++;
    else if (i.severity === "warning" && !isCompleteness(i)) penalty += WARNING_COST;
    else if (i.severity === "note" && !isCompleteness(i)) penalty += NOTE_COST;
  }
  return { errors, penalty, issues };
}

/** The Pareto frontier of a group: no cheaper candidate scores as well. */
function frontier<P>(g: Group<P>): Pick<P>[] {
  const sorted = [...g.candidates].sort((a, b) => a.cost - b.cost || b.util - a.util);
  const out: Pick<P>[] = [];
  let best = -Infinity;
  for (const c of sorted) {
    if (c.util > best + 1e-9) {
      out.push(c);
      best = c.util;
    }
  }
  return out;
}

type Move<P> = { changes: [number, Pick<P>][]; dCost: number; dUtil: number; rank: number };

function search<P extends GuidedProduct>(env: Env<P>, groups: Group<P>[], layout: string, target: number): Plan<P> | null {
  const cap = target * CAP;
  const totalWeight = groups.reduce((s, g) => s + g.weight, 0);

  // 1. Greedy: each group's best candidate within its share of the target that adds no error.
  const picks: (Pick<P> | null)[] = groups.map(() => null);
  for (let gi = 0; gi < groups.length; gi++) {
    const g = groups[gi]!;
    const alloc = (target * g.weight) / totalWeight;
    const under = g.candidates.filter((c) => c.cost <= alloc * 1.15).sort((a, b) => b.util - a.util);
    const over = g.candidates.filter((c) => c.cost > alloc * 1.15).sort((a, b) => a.cost - b.cost);
    let chosen: Pick<P> | null = null;
    let tries = 0;
    for (const c of [...under, ...over]) {
      picks[gi] = c;
      if (evaluate(env, layout, picks).errors === 0) {
        chosen = c;
        break;
      }
      if (++tries > 60) break;
    }
    if (!chosen) return null;
    picks[gi] = chosen;
  }

  let state = picks as Pick<P>[];
  let cost = state.reduce((s, p) => s + p.cost, 0);
  let current = evaluate(env, layout, state);
  let score = state.reduce((s, p) => s + p.util, 0) - current.penalty;
  const fronts = groups.map(frontier);

  for (let iter = 0; iter < MAX_ITERATIONS; iter++) {
    const over = cost > cap;
    const moves: Move<P>[] = [];
    for (let gi = 0; gi < groups.length; gi++) {
      const cur = state[gi]!;
      for (const c of groups[gi]!.candidates) {
        if (c === cur) continue;
        const dCost = c.cost - cur.cost;
        const dUtil = c.util - cur.util;
        if (over) {
          if (dCost >= -0.5) continue;
          moves.push({ changes: [[gi, c]], dCost, dUtil, rank: dUtil / -dCost });
        } else {
          if (cost + dCost > cap) continue;
          // Small losses are allowed when a warning might go away with the swap.
          if (dUtil <= 1e-9 && !(current.penalty >= WARNING_COST && dUtil > -WARNING_COST)) continue;
          moves.push({ changes: [[gi, c]], dCost, dUtil, rank: dUtil });
        }
      }
    }
    if (!over) {
      // Paired moves: spend less in one group to spend more in another.
      for (let a = 0; a < groups.length; a++) {
        for (let b = 0; b < groups.length; b++) {
          if (a === b) continue;
          const curA = state[a]!;
          const curB = state[b]!;
          for (const ca of fronts[a]!) {
            if (ca.cost >= curA.cost) continue;
            for (const cb of fronts[b]!) {
              if (cb.cost <= curB.cost) continue;
              const dCost = ca.cost - curA.cost + cb.cost - curB.cost;
              if (cost + dCost > cap) continue;
              const dUtil = ca.util - curA.util + cb.util - curB.util;
              if (dUtil <= 1e-9) continue;
              moves.push({ changes: [[a, ca], [b, cb]], dCost, dUtil, rank: dUtil });
            }
          }
        }
      }
    }
    if (moves.length === 0) break;
    moves.sort((x, y) => y.rank - x.rank);

    let accepted: { next: Pick<P>[]; ev: Eval; score: number; dCost: number } | null = null;
    let checked = 0;
    for (const m of moves) {
      if (checked >= (over ? 80 : 16)) break;
      const next = [...state];
      for (const [gi, c] of m.changes) next[gi] = c;
      const ev = evaluate(env, layout, next);
      checked++;
      if (ev.errors > 0) continue;
      const nextScore = score + m.dUtil + current.penalty - ev.penalty;
      if (over) {
        // Over budget: take the cheapest loss per dollar saved that stays error-free.
        accepted = { next, ev, score: nextScore, dCost: m.dCost };
        break;
      }
      if (nextScore > score + 1e-6 && (accepted === null || nextScore > accepted.score)) {
        accepted = { next, ev, score: nextScore, dCost: m.dCost };
      }
    }
    if (!accepted) break;
    state = accepted.next;
    cost += accepted.dCost;
    current = accepted.ev;
    score = accepted.score;
  }

  return { layout, picks: state, total: Math.round(cost * 100) / 100, issues: current.issues, score };
}

// ---------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------

const SLOT_ORDER = new Map<Slot, number>(
  (["display", "screen", "receiver", "amplifier", "soundbar", "front", "center", "surround", "rear", "height", "subwoofer", "source"] as Slot[]).map(
    (s, i) => [s, i],
  ),
);

function toOption<P extends GuidedProduct>(
  env: Env<P>,
  plan: Plan<P>,
  displayKind: "tv" | "projector",
  notes: string[],
  meta: { key: PlanOption["key"]; label: string; share: number; target: number },
): PlanOption<P> {
  const lines: PlanLine<P>[] = plan.picks
    .flatMap((p) => p.lines)
    .sort((a, b) => (SLOT_ORDER.get(a.slot) ?? 99) - (SLOT_ORDER.get(b.slot) ?? 99))
    .map((l) => {
      const owned = env.owned.has(l.product._id);
      return { slot: l.slot, qty: l.qty, product: l.product, cost: owned ? 0 : (lineCost(l) ?? 0), owned, why: [] };
    });
  const ctx = { layout: plan.layout, room: env.answers.room, priorities: env.answers.priorities, lines };
  for (const l of lines) l.why = explainLine(l, ctx);
  const total = Math.round(lines.reduce((s, l) => s + l.cost, 0) * 100) / 100;
  return {
    ...meta,
    total,
    layout: plan.layout,
    displayKind,
    lines,
    issues: plan.issues.filter((i) => i.severity === "warning" || i.severity === "note"),
    notes,
  };
}
