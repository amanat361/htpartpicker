/**
 * Compatibility engine: pure TypeScript, no React or Convex runtime.
 *
 * - evaluateBuild: every issue in a build, worst first, plus "ok" results for
 *   the important checks that pass so the UI can show what was checked.
 * - checkCandidate: what adding (or swapping in) one product would cause.
 * - summarizeBuild: totals, speaker and channel counts, rough power draw.
 */
import { neededSlotQty, parseLayout } from "../catalog/layout";
import { SLOTS, productFitsSlot } from "../catalog/types";
import { lineCost } from "../build/cost";
import { SOUNDBAR_LAYOUT, buildView, issue, num, str, type BuildView } from "./context";
import {
  ceilingSurrounds,
  frontHeadroom,
  layoutGaps,
  missingEssentials,
  orphanAmplifier,
  receiverChannels,
  soundbarRules,
  speakerImpedance,
  speakerPower,
  subwoofers,
  timbreMatch,
} from "./rules/audio";
import { displayFitsWall, projectorBrightness, projectorScreenMatch, projectorThrow, viewingDistance } from "./rules/display";
import { dolbyVision, earc, hdmi21, hdmiInputs } from "./rules/video";
import {
  SEVERITY_ORDER,
  type BuildContext,
  type BuildLine,
  type BuildSummary,
  type CandidateStatus,
  type Issue,
  type Product,
  type Slot,
} from "./types";

export * from "./types";

type Rule = (v: BuildView) => Issue[];

/** Every rule, in the order issues of equal severity are listed. */
const RULES: Rule[] = [
  missingEssentials,
  soundbarRules,
  orphanAmplifier,
  receiverChannels,
  layoutGaps,
  ceilingSurrounds,
  speakerImpedance,
  speakerPower,
  frontHeadroom,
  subwoofers,
  hdmi21,
  hdmiInputs,
  earc,
  dolbyVision,
  projectorThrow,
  projectorScreenMatch,
  projectorBrightness,
  viewingDistance,
  displayFitsWall,
  timbreMatch,
];

/** Receiver-path rules don't apply when a soundbar does the audio. */
const RECEIVER_ONLY = new Set<Rule>([receiverChannels, speakerImpedance, speakerPower, frontHeadroom]);

export function evaluateBuild(ctx: BuildContext): Issue[] {
  const v = buildView(ctx);
  if (v.lines.length === 0) return [];
  const out: Issue[] = [];
  for (const rule of RULES) {
    if (v.soundbarMode && RECEIVER_ONLY.has(rule)) continue;
    out.push(...rule(v));
  }
  // Stable sort: severity first, rule order second.
  return out
    .map((x, i) => [x, i] as const)
    .sort((a, b) => SEVERITY_ORDER[a[0].severity] - SEVERITY_ORDER[b[0].severity] || a[1] - b[1])
    .map(([x]) => x);
}

/**
 * Issues about what the build still lacks, never blamed on a candidate. `layout-extra-*` and
 * `layout-invalid` are not completeness: extra speakers that stay silent are the candidate's doing.
 */
export function isCompleteness(i: Issue): boolean {
  return (
    i.id.startsWith("layout-missing-") ||
    i.id.startsWith("layout-short-") ||
    i.id === "layout-sub-missing" ||
    i.id === "layout-sub-short" ||
    i.id === "layout-complete" ||
    i.id.startsWith("missing-")
  );
}

/** Quantity a product gets when it goes into a slot (mirrors convex/builds.ts). */
export function defaultQtyFor(slot: Slot, layout: string, lines: readonly BuildLine[]): number {
  const meta = SLOTS[slot];
  const parsed = parseLayout(layout);
  if (parsed && meta.qtyIsSpeakers) {
    const q = neededSlotQty(parsed, lines)[slot as "front" | "center" | "surround" | "rear" | "height"];
    if (q > 0) return Math.min(q, meta.maxQty);
  }
  return meta.defaultQty;
}

/** The build with `candidate` put in `slot` (added to multi slots, swapped into single ones). */
export function withCandidate(ctx: BuildContext, candidate: Product, slot: Slot): BuildContext {
  const meta = SLOTS[slot];
  const existing = ctx.lines.filter((l) => l.slot === slot);
  if (existing.some((l) => l.product._id === candidate._id)) return ctx;
  let lines: BuildLine[];
  if (meta.multi) {
    lines = [...ctx.lines, { slot, qty: meta.defaultQty, product: candidate }];
  } else {
    const qty = existing[0]?.qty ?? defaultQtyFor(slot, ctx.layout, ctx.lines);
    lines = [...ctx.lines.filter((l) => l.slot !== slot), { slot, qty: Math.min(qty, meta.maxQty), product: candidate }];
  }
  // Display swaps between TV and projector keep the screen; nothing else to fix up.
  return { ...ctx, lines };
}

/** What a speaker slot is called in a "Not a ..." verdict. */
const SLOT_NOUN: Partial<Record<Slot, string>> = {
  front: "front speaker",
  center: "center speaker",
  surround: "surround speaker",
  rear: "rear surround",
  height: "height speaker",
};

const ROLE_NOUN: Record<string, string> = {
  tower: "a tower",
  bookshelf: "a bookshelf speaker",
  center: "a center speaker",
  surround: "a surround speaker",
  height: "a height speaker",
  "in-ceiling": "an in-ceiling speaker",
  "in-wall": "an in-wall speaker",
  "atmos-module": "an Atmos module",
  "satellite-pack": "a satellite pack",
};

const ROLE_PLURAL: Record<string, string> = {
  tower: "towers",
  bookshelf: "bookshelf speakers",
  center: "center speakers",
  surround: "surround speakers",
  height: "height speakers",
  "in-ceiling": "in-ceiling speakers",
  "in-wall": "in-wall speakers",
  "atmos-module": "Atmos modules",
  "satellite-pack": "satellite packs",
};

function listOr(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} or ${items[items.length - 1]}`;
}

/** The verdict for a product that can't go in a slot at all (a center speaker in Front L/R). */
export function slotMismatch(candidate: Product, slot: Slot): Issue {
  const meta = SLOTS[slot];
  const role = str(candidate, "role");
  const noun = SLOT_NOUN[slot];
  const sameCategory = (meta.categories as readonly string[]).includes(candidate.category);
  if (noun && sameCategory) {
    const accepts = (meta.speakerRoles ?? []).map((r) => ROLE_PLURAL[r] ?? r);
    const is = role ? (ROLE_NOUN[role] ?? `a ${role} speaker`) : "a speaker with no listed type";
    return issue(
      "slot-mismatch",
      "error",
      `Not a ${noun}`,
      `The ${candidate.name} is ${is}. ${meta.label} takes ${listOr(accepts)}.`,
      { slots: [slot], products: [candidate] },
    );
  }
  return issue(
    "slot-mismatch",
    "error",
    `Doesn't fit ${meta.label}`,
    `The ${candidate.name} can't go in the ${meta.label.toLowerCase()} slot.`,
    { slots: [slot], products: [candidate] },
  );
}

const RECEIVER_PATH_SLOTS = new Set<Slot>(["receiver", "amplifier", "front", "center", "surround", "rear", "height"]);

export function checkCandidate(
  ctx: BuildContext,
  candidate: Product,
  slot: Slot,
): { status: CandidateStatus; issues: Issue[] } {
  const role = str(candidate, "role");
  if (!productFitsSlot(slot, { category: candidate.category, speakerRole: role })) {
    return { status: "incompatible", issues: [slotMismatch(candidate, slot)] };
  }
  // A soundbar setup has no receiver path: receivers, amps and passive speakers have nothing to
  // plug into, so they can't count as compatible with it.
  if (ctx.layout === SOUNDBAR_LAYOUT && RECEIVER_PATH_SLOTS.has(slot)) {
    return {
      status: "incompatible",
      issues: [
        issue(
          "soundbar-vs-receiver",
          "error",
          "Not used with a soundbar",
          `Your build is set up for a soundbar, so the ${candidate.name} has nothing to connect to. Switch the layout to a speaker layout to use it.`,
          { slots: [slot], products: [candidate], guide: "soundbar-vs-receiver" },
        ),
      ],
    };
  }
  const issues = evaluateBuild(withCandidate(ctx, candidate, slot)).filter(
    (i) => i.severity !== "ok" && !isCompleteness(i) && i.productIds.includes(candidate._id),
  );
  const status: CandidateStatus = issues.some((i) => i.severity === "error")
    ? "incompatible"
    : issues.some((i) => i.severity === "warning")
      ? "warning"
      : "compatible";
  return { status, issues };
}

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

/** Class D amps convert ~85% of wall power to output, AB/G/H about half. */
function ampEfficiency(cls: string | null): number {
  return cls === "D" ? 0.85 : 0.5;
}

/**
 * Rough wall draw at loud movie levels: amplifiers at 1/8 rated power (the
 * FTC preconditioning level for "loud music") plus idle draw, displays at
 * typical draw, subwoofers at 1/8 of their rated amp, sources at typical draw.
 */
function estimatePower(v: BuildView): number | undefined {
  let w = 0;
  const r = v.receiver;
  if (r) {
    const ch = v.isProcessor ? 0 : (num(r, "amplifiedChannels") ?? 0);
    const wpc = num(r, "wattsPerChannel") ?? 0;
    w += (v.isProcessor ? 40 : 60) + (ch * wpc) / 8 / 0.5;
  }
  for (const l of v.amps) {
    const ch = num(l.product, "channels") ?? 0;
    const wpc = num(l.product, "wattsPerChannel8") ?? 0;
    w += l.qty * (30 + (ch * wpc) / 8 / ampEfficiency(str(l.product, "class")));
  }
  for (const l of v.subs) {
    const rms = num(l.product, "ampWattsRms") ?? 0;
    w += l.qty * (10 + rms / 8 / 0.85);
  }
  if (v.tv) w += (num(v.tv, "sizeIn") ?? 65) * 1.8;
  if (v.projector) {
    const lumens = num(v.projector, "lumens") ?? 2500;
    w += lumens * (str(v.projector, "lightSource") === "Lamp" ? 0.13 : 0.11);
  }
  if (v.soundbar) w += 60;
  for (const l of v.sources) {
    const kind = str(l.product, "kind");
    w += l.qty * (kind === "Console" ? 180 : kind === "Disc Player" ? 25 : 8);
  }
  return w > 0 ? Math.round(w / 10) * 10 : undefined;
}

export function summarizeBuild(ctx: BuildContext): BuildSummary {
  const v = buildView(ctx);
  let total = 0;
  let priced = 0;
  let unpriced = 0;
  for (const line of v.lines) {
    const cost = lineCost(line);
    if (cost === null) unpriced++;
    else {
      priced++;
      total += cost;
    }
  }
  let channelsAvailable: number | null = null;
  const r = v.receiver;
  if (r) {
    const internal = v.isProcessor ? 0 : (num(r, "amplifiedChannels") ?? 0);
    const preOuts = v.isProcessor || r.specs.preOuts === true;
    const powered = internal + (preOuts ? v.ampChannels : 0);
    const processing = num(r, "processingChannels");
    channelsAvailable = processing === null ? powered : Math.min(powered, processing);
  }
  const summary: BuildSummary = {
    total: priced > 0 ? Math.round(total * 100) / 100 : null,
    pricedLines: priced,
    unpricedLines: unpriced,
    speakerCount: v.speakerCount,
    channelsNeeded: v.channelsNeeded,
    channelsAvailable,
  };
  const power = estimatePower(v);
  if (power !== undefined) summary.estimatedPowerW = power;
  return summary;
}

export { lineCost, lineUnits, priceOf } from "../build/cost";
