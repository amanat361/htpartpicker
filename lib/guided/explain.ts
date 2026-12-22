/**
 * Why-lines: one to three short reasons per plan line, from the product's
 * specs and its place in the plan ("Dirac Live room correction",
 * "Matches the KEF Q Meta front stage").
 */
import { sentenceCase } from "../catalog/categories";
import { builtInHeightLines, builtInHeights, hasBuiltInHeight, parseLayout } from "../catalog/layout";
import { bool, list, num, str } from "../compat/context";
import type { Product } from "../compat/types";
import {
  footLamberts,
  diagonalFromWidth,
  screenWidthFromDiagonal,
  throwDistanceRange,
  viewingAngleDeg,
} from "../build/geometry";
import type { GuidedRoom, PlanLine, Priorities } from "./types";

const fmt = (n: number, digits = 1) => n.toLocaleString("en-US", { maximumFractionDigits: digits });

// ---------------------------------------------------------------------------
// Series names
// ---------------------------------------------------------------------------

const UPPER_WORDS = new Set(["se", "xt", "rt", "rci", "ls", "mk", "ii", "iii", "iv", "vi", "es", "hts", "ci", "cs", "ss"]);

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function wordCase(w: string): string {
  if (UPPER_WORDS.has(w) || /\d/.test(w) || w.length === 1) return w.toUpperCase();
  return w.charAt(0).toUpperCase() + w.slice(1);
}

/** "KEF Q Meta" for family "kef-q-meta"; the brand alone when the product has no family. */
export function seriesName(p: Pick<Product, "brand" | "family">): string {
  if (!p.family) return p.brand;
  const brandSlug = slugify(p.brand);
  const firstWord = brandSlug.split("-")[0] ?? brandSlug;
  let rest = p.family;
  for (const prefix of [brandSlug, firstWord]) {
    if (rest.startsWith(`${prefix}-`)) {
      rest = rest.slice(prefix.length + 1);
      break;
    }
  }
  const words = rest.split("-").filter(Boolean).map(wordCase);
  return words.length === 0 ? p.brand : `${p.brand} ${words.join(" ")}`;
}

export function sameSeries(a: Product | undefined, b: Product | undefined): boolean {
  return !!a && !!b && a.family !== null && a.family !== undefined && a.family === b.family;
}

// ---------------------------------------------------------------------------
// Room correction
// ---------------------------------------------------------------------------

/** Room correction as people say it, or null when the receiver has none we know of. */
export function roomCorrectionLine(rc: string | null): string | null {
  if (!rc) return null;
  const s = rc.toLowerCase();
  const diracOptional = s.includes("dirac") && (s.includes("optional") || s.includes("upgrade"));
  if (s.includes("dirac") && !diracOptional) return "Dirac Live room correction";
  if (s.includes("arc genesis")) return "Anthem ARC Genesis room correction";
  if (s.includes("xt32")) return diracOptional ? "Audyssey XT32, Dirac Live ready" : "Audyssey MultEQ XT32 room correction";
  if (diracOptional) return "Dirac Live ready as an upgrade";
  if (s.includes("multeq xt")) return "Audyssey MultEQ XT room correction";
  if (s.includes("ypao")) return "Yamaha YPAO room correction";
  if (s.includes("accueq")) return "Onkyo AccuEQ room correction";
  if (s.includes("audyssey")) return "Audyssey room correction";
  return `${rc} room correction`;
}

/** Score bump for room correction quality, used by the recommender. */
export function roomCorrectionScore(rc: string | null): number {
  if (!rc) return 0;
  const s = rc.toLowerCase();
  const diracOptional = s.includes("dirac") && (s.includes("optional") || s.includes("upgrade"));
  if (s.includes("dirac") && !diracOptional) return 0.25;
  if (s.includes("arc genesis")) return 0.22;
  if (s.includes("xt32")) return diracOptional ? 0.15 : 0.12;
  if (diracOptional) return 0.06;
  if (s.includes("ypao") && (s.includes("3d") || s.includes("multipoint"))) return 0.05;
  return 0;
}

// ---------------------------------------------------------------------------
// Why-lines
// ---------------------------------------------------------------------------

export type ExplainContext = {
  layout: string;
  room: GuidedRoom;
  priorities: Priorities;
  lines: readonly PlanLine[];
};

function first(ctx: ExplainContext, slot: PlanLine["slot"]): Product | undefined {
  return ctx.lines.find((l) => l.slot === slot)?.product;
}

function angleLine(widthIn: number, diagIn: number, seatFt: number): string {
  return `${fmt(diagIn, 0)}" fills ${fmt(viewingAngleDeg(widthIn, seatFt), 0)}° from ${fmt(seatFt)} ft`;
}

function speakerMatch(p: Product, front: Product | undefined, noun: string): string | null {
  if (!front || front._id === p._id) return null;
  if (sameSeries(p, front)) return `Matches the ${seriesName(front)} ${noun}`;
  if (p.brand === front.brand) return `Same ${p.brand} voicing as the fronts`;
  return null;
}

/** Speakers as the front, surround and rear slots are called mid-sentence. */
const EAR_NOUN: Partial<Record<PlanLine["slot"], string>> = { front: "fronts", surround: "surrounds", rear: "rears" };

function joinAnd(xs: string[]): string {
  return xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
}

/** "2 to buy, not 4: the fronts have up-firing drivers built in", when some heights are built in. */
function builtInReason(line: PlanLine, ctx: ExplainContext, heights: number): string | null {
  const built = builtInHeightLines(ctx.lines);
  if (built.length === 0 || line.qty >= heights) return null;
  const where = joinAnd(built.map((l) => EAR_NOUN[l.slot] ?? "speakers"));
  return `Only ${line.qty} needed, not ${heights}: the ${where} have up-firing drivers built in`;
}

/**
 * Where up-firing modules go: on the fronts for two, on the fronts and the rears (or the surrounds,
 * without rears) for four, on all three for six. Speakers with built-in drivers are already done.
 */
function modulePlacement(qty: number, ctx: ExplainContext): string {
  const hasRears = ctx.lines.some((l) => l.slot === "rear");
  const total = qty + builtInHeights(ctx.lines);
  const spots: PlanLine["slot"][] = total >= 6 && hasRears ? ["front", "surround", "rear"] : ["front", hasRears ? "rear" : "surround"];
  const done = new Set(builtInHeightLines(ctx.lines).map((l) => l.slot));
  const open = spots.filter((s) => !done.has(s)).slice(0, Math.max(1, Math.ceil(qty / 2)));
  return `Sit on top of the ${joinAnd(open.map((s) => EAR_NOUN[s]!))}`;
}

function heightPlacement(heights: number, ctx: ExplainContext): string {
  // Dolby Atmos speaker placement: top middle 65-100 degrees elevation; top front and top rear 30-55 degrees.
  // Built-in drivers in the fronts are the top front pair, so the pair to place is the top rear one.
  if (heights === 2 && builtInHeightLines(ctx.lines).some((l) => l.slot === "front")) return "Top rear, 30 to 55° up, behind the seats";
  return heights >= 4 ? "Top front and top rear, 30 to 55° up from the seats" : "Top middle, 65 to 100° up, above the seats";
}

export function explainLine(line: PlanLine, ctx: ExplainContext): string[] {
  const p = line.product;
  const out: (string | null)[] = [];
  const room = ctx.room;
  const front = first(ctx, "front");
  const parsed = parseLayout(ctx.layout);
  if (line.owned) out.push("Already yours, $0 in this plan");

  switch (line.slot) {
    case "display": {
      if (p.category === "tv") {
        const size = num(p, "sizeIn");
        if (size !== null) out.push(angleLine(num(p, "widthIn") ?? screenWidthFromDiagonal(size), size, room.seatDistanceFt));
        const hz = num(p, "refreshHz");
        const h21 = num(p, "hdmi21Ports");
        if (ctx.priorities.gaming && hz !== null && hz >= 120 && h21) out.push(`4K${fmt(hz, 0)} on ${h21} HDMI 2.1 ${h21 === 1 ? "port" : "ports"}`);
        const panel = str(p, "panel");
        if (panel) out.push(`${panel} panel${list(p, "hdr")?.includes("Dolby Vision") ? " with Dolby Vision" : ""}`);
      } else {
        const screen = first(ctx, "screen");
        const diag = num(screen, "diagonalIn");
        const tMin = num(p, "throwRatioMin");
        const tMax = num(p, "throwRatioMax") ?? tMin;
        if (bool(p, "ust") === true) {
          out.push("Ultra short throw: sits just in front of the wall");
        } else if (diag !== null && tMin !== null && tMax !== null) {
          const r = throwDistanceRange({ throwRatioMin: tMin, throwRatioMax: tMax }, diag);
          const fixed = Math.abs(r.maxFt - r.minFt) < 0.05;
          out.push(`Throws ${diag}" from ${fixed ? fmt(r.minFt) : `${fmt(r.minFt)} to ${fmt(r.maxFt)}`} ft, fits your ${fmt(room.lengthFt)} ft room`);
        }
        const lumens = num(p, "lumens");
        if (lumens !== null && diag !== null) {
          const width = num(screen, "widthIn") ?? screenWidthFromDiagonal(diag);
          const fl = footLamberts(lumens * 0.7, diagonalFromWidth(width), "16:9", num(screen, "gain") ?? 1);
          out.push(`${fmt(lumens, 0)} lumens, about ${fmt(fl, 0)} fL on the screen`);
        }
        if (ctx.priorities.gaming && bool(p, "hdmi21") === true) out.push("4K120 over HDMI 2.1");
        else {
          if (bool(p, "pixelShift4K") === true) out.push("4K by pixel shift");
          else if (str(p, "nativeResolution") === "4K") out.push("Native 4K");
        }
      }
      break;
    }
    case "screen": {
      const diag = num(p, "diagonalIn");
      if (diag !== null) out.push(angleLine(num(p, "widthIn") ?? screenWidthFromDiagonal(diag), diag, room.seatDistanceFt));
      const material = str(p, "material");
      if (material === "CLR/UST ALR") out.push("Ceiling light rejecting, made for ultra short throw");
      else if (material) {
        const gain = num(p, "gain");
        out.push(`${sentenceCase(material)}${gain !== null ? `, ${fmt(gain, 2)} gain` : ""}`);
      }
      break;
    }
    case "receiver": {
      out.push(roomCorrectionLine(str(p, "roomCorrection")));
      const amp = ctx.lines.find((l) => l.slot === "amplifier");
      const ch = num(p, "amplifiedChannels") ?? 0;
      if (parsed) {
        const need = parsed.bed + parsed.heights;
        if (amp) out.push(str(p, "kind") === "Processor" ? `${num(p, "processingChannels") ?? need}-channel processing for ${ctx.layout}` : `${ch} channels built in, the amplifier covers the rest`);
        else out.push(`${ch} amplified channels for ${ctx.layout}${ch > need ? `, ${ch - need} to spare` : ""}`);
      }
      const h21 = num(p, "hdmi21Inputs");
      if (ctx.priorities.gaming && h21) out.push(`${h21} HDMI 2.1 ${h21 === 1 ? "input" : "inputs"} for 4K120`);
      else {
        const w = num(p, "wattsPerChannel");
        if (w !== null) out.push(`${fmt(w, 0)} W per channel`);
      }
      break;
    }
    case "amplifier": {
      const ch = (num(p, "channels") ?? 0) * line.qty;
      out.push(`Adds ${ch} channels of power on the pre-outs`);
      const w = num(p, "wattsPerChannel8");
      if (w !== null) out.push(`${fmt(w, 0)} W per channel into 8 ohms`);
      break;
    }
    case "front": {
      const role = str(p, "role");
      if (role === "tower") out.push(ctx.priorities.music ? "Towers: full range for music" : "Towers: deeper bass, bigger front stage");
      else out.push("Bookshelf pair, the sub carries the low end");
      if (parsed && parsed.heights > 0 && hasBuiltInHeight(p)) {
        out.push(`Up-firing Atmos drivers built in: ${Math.min(line.qty, parsed.heights)} of the ${parsed.heights} heights`);
      }
      out.push(`${seriesName(p)} series`);
      const sens = num(p, "sensitivityDb");
      if (sens !== null) out.push(`${fmt(sens)} dB sensitivity`);
      break;
    }
    case "center": {
      out.push(speakerMatch(p, front, "front stage") ?? "Dedicated center for clear dialogue");
      out.push("Sits at 0°, centered under or behind the screen");
      break;
    }
    case "surround":
    case "rear": {
      const role = str(p, "role");
      out.push(speakerMatch(p, front, "fronts"));
      if (role === "in-ceiling" || role === "in-wall") out.push(`${role === "in-ceiling" ? "In-ceiling" : "In-wall"}, out of sight`);
      out.push(line.slot === "surround" ? "Place at 90 to 110°, beside the seats" : "Place at 135 to 150°, behind the seats");
      break;
    }
    case "height": {
      const role = str(p, "role");
      if (parsed) out.push(builtInReason(line, ctx, parsed.heights));
      out.push(speakerMatch(p, front, "fronts"));
      if (role === "atmos-module") {
        out.push(modulePlacement(line.qty, ctx));
        out.push("Upfiring modules, no ceiling work");
      } else {
        if (role === "in-ceiling") out.push("In-ceiling, flush and out of sight");
        out.push(heightPlacement(line.qty, ctx));
      }
      break;
    }
    case "subwoofer": {
      const d = num(p, "driverIn");
      const w = num(p, "ampWattsRms");
      if (d !== null) out.push(`${fmt(d)}" driver${w !== null ? `, ${fmt(w, 0)} W` : ""}`);
      if (line.qty >= 2) out.push(`${line.qty} subs smooth bass across the seats`);
      const enc = str(p, "enclosure");
      if (enc === "Sealed" && ctx.priorities.music) out.push("Sealed: tight, fast bass for music");
      else if (enc === "Ported" && ctx.priorities.movies) out.push("Ported: more output for movie effects");
      break;
    }
    case "soundbar": {
      const ch = str(p, "channels");
      if (ch) out.push(`${ch} channels${bool(p, "atmos") === true ? " with Dolby Atmos" : ""}`);
      if (bool(p, "subIncluded") === true) out.push("Subwoofer included");
      if (bool(p, "rearsIncluded") === true) out.push("Rear speakers included");
      if (bool(p, "earc") === true) out.push("eARC from the TV");
      break;
    }
    case "source": {
      const kind = str(p, "kind");
      const dv = list(p, "hdr")?.includes("Dolby Vision") ?? false;
      if (kind === "Disc Player") out.push(`4K Blu-ray${dv ? " with Dolby Vision" : ""}, the best picture and sound`);
      else out.push(`4K streaming${dv ? " with Dolby Vision" : ""}${bool(p, "atmos") === true ? " and Atmos" : ""}`);
      break;
    }
  }
  return out.filter((x): x is string => typeof x === "string" && x.length > 0).slice(0, 3);
}
