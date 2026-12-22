/**
 * Audio rules: receiver channels and processing, amplifiers, impedance,
 * power, sensitivity, subwoofers, layout gaps, soundbars, timbre matching.
 */
import { peakSplDb } from "../../build/geometry";
import {
  bool,
  dropTo,
  fmt,
  issue,
  layoutString,
  names,
  num,
  plural,
  slotsOf,
  str,
  unique,
  type BuildView,
  type SpeakerSlot,
} from "../context";
import type { ParsedLayout } from "../../catalog/layout";
import type { Issue, Product } from "../types";

/** Peak level at the seat below which we flag fronts as short on headroom. */
const HEADROOM_FLOOR_DB = 97;
/** Below this sensitivity (dB, 2.83 V/1 m) a low-impedance speaker makes a receiver work hard. */
const LOW_SENSITIVITY_DB = 88;

// ---------------------------------------------------------------------------
// Receiver channels, processing, amplifiers
// ---------------------------------------------------------------------------

export function receiverChannels(v: BuildView): Issue[] {
  const r = v.receiver;
  if (!r || !v.layout) return [];
  const out: Issue[] = [];
  const L = v.layoutStr;
  const need = v.channelsNeeded;
  const amp = v.ampLine?.product;
  const internal = v.isProcessor ? 0 : (num(r, "amplifiedChannels") ?? 0);
  const processing = num(r, "processingChannels");
  const preOuts = v.isProcessor ? true : bool(r, "preOuts");
  const ampUsable = v.ampChannels > 0 && preOuts === true;
  const powered = internal + (ampUsable ? v.ampChannels : 0);
  const kindWord = v.isProcessor ? "processor" : "receiver";

  if (v.layout.heights > 0 && bool(r, "atmos") === false) {
    out.push(
      issue(
        "receiver-atmos",
        "error",
        `Receiver doesn't decode Dolby Atmos`,
        `The ${r.name} has no Dolby Atmos decoding, so the height speakers in ${L} would stay silent. Choose an Atmos receiver, or switch to ${layoutString(v.layout.bed, v.layout.subs, 0)}.`,
        { slots: ["receiver", "height"], products: [r], guide: "atmos-heights" },
      ),
    );
  }

  const processingShort = processing !== null && processing < need;
  if (processingShort) {
    const drop = dropTo(v.layout, processing);
    out.push(
      issue(
        "receiver-processing",
        "error",
        `${cap(kindWord)} processes ${processing} of ${need} channels`,
        `The ${r.name} processes ${processing} channels; your ${L} layout needs ${need}. An external amplifier adds power, not channels, so choose a ${kindWord} with ${need}-channel processing${drop ? `, or ${drop}` : ""}.`,
        { slots: ["receiver"], products: [r], guide: "receiver-channels" },
      ),
    );
  }

  if (v.ampChannels > 0 && amp && !v.isProcessor) {
    if (preOuts === false) {
      out.push(
        issue(
          "amplifier-no-preouts",
          "warning",
          "Amplifier can't connect to the receiver",
          `The ${r.name} has no pre-outs, so the ${amp.name} has nothing to plug into and adds no channels. Choose a receiver with pre-outs, or remove the amplifier.`,
          { slots: ["receiver", "amplifier"], products: [r, amp], guide: "external-amplifiers" },
        ),
      );
    } else if (preOuts === null) {
      out.push(
        issue(
          "amplifier-preouts-unknown",
          "note",
          "Check the receiver's pre-outs",
          `We couldn't confirm the ${r.name} has pre-outs for the ${amp.name}. Check its back panel before counting on the amplifier's ${plural(v.ampChannels, "channel")}.`,
          { slots: ["receiver", "amplifier"], products: [r, amp], guide: "external-amplifiers" },
        ),
      );
    }
  }

  const ampsInvolved = ampUsable ? [r, amp] : [r];
  const ampSlots = ampUsable ? (["receiver", "amplifier"] as const) : (["receiver"] as const);

  if (powered < need && !processingShort) {
    const short = need - powered;
    if (v.isProcessor) {
      out.push(
        issue(
          "receiver-amplification",
          "error",
          v.ampChannels === 0 ? "Processor needs power amplifiers" : `Amplifiers power ${powered} of ${need} speakers`,
          v.ampChannels === 0
            ? `The ${r.name} is a processor with no built-in amplifiers; your ${L} layout needs ${need} channels of amplification. Add power amplifiers with ${need} channels in total.`
            : `The ${r.name} has no built-in amplifiers and the ${amp?.name ?? "amplifier"} adds ${v.ampChannels}; your ${L} layout needs ${need}. Add ${plural(short, "more channel")} of amplification.`,
          { slots: [...ampSlots], products: ampsInvolved, guide: "external-amplifiers" },
        ),
      );
    } else if (preOuts === true) {
      const drop = dropTo(v.layout, powered);
      const head = ampUsable
        ? `The ${r.name} and ${amp!.name} power ${powered} speakers together`
        : `The ${r.name} powers ${powered} speakers`;
      out.push(
        issue(
          "receiver-amplification",
          "error",
          `${ampUsable ? "Receiver and amplifier power" : "Receiver powers"} ${powered} of ${need} speakers`,
          `${head}; your ${L} layout needs ${need}. Add ${ampUsable ? "an amplifier with" : "a"} ${short}${ampUsable ? " more channels" : "-channel amplifier"} on its pre-outs${drop ? `, or ${drop}` : ""}.`,
          { slots: [...ampSlots], products: ampsInvolved, guide: "external-amplifiers" },
        ),
      );
    } else {
      const drop = dropTo(v.layout, powered);
      out.push(
        issue(
          "receiver-amplification",
          "error",
          `Receiver powers ${powered} of ${need} speakers`,
          `The ${r.name} powers ${powered} speakers and ${preOuts === false ? "has no" : "we couldn't confirm it has"} pre-outs for an external amplifier; your ${L} layout needs ${need}. Choose a receiver with ${need} channels${drop ? `, or ${drop}` : ""}.`,
          { slots: ["receiver"], products: [r], guide: "receiver-channels" },
        ),
      );
    }
  } else if (!processingShort) {
    const detailParts = [
      v.isProcessor
        ? `${v.ampChannels} amplifier channels from the ${names(v.amps.map((l) => l.product))}`
        : `${internal} built-in channels${ampUsable ? ` plus ${v.ampChannels} from the ${amp!.name}` : ""}`,
    ];
    if (processing !== null) detailParts.push(`${processing}-channel processing`);
    out.push(
      issue(
        "receiver-channels",
        "ok",
        `${ampUsable || v.isProcessor ? "Amplification covers" : "Receiver powers"} all ${need} speakers`,
        `The ${r.name} has ${detailParts.join(" and ")}, enough for ${L}.`,
        { slots: [...ampSlots], products: ampsInvolved, guide: "receiver-channels" },
      ),
    );
    if (processing === null && powered > internal) {
      out.push(
        issue(
          "receiver-processing-unknown",
          "note",
          "Check the receiver's processing channels",
          `The amplifier relies on the ${r.name} decoding all ${need} channels of ${L}, and we don't have its processing channel count. Confirm it supports ${L} before buying.`,
          { slots: ["receiver"], products: [r], guide: "receiver-channels" },
        ),
      );
    }
  }
  return out;
}

/** A power amplifier without a receiver or processor feeding it. */
export function orphanAmplifier(v: BuildView): Issue[] {
  const amp = v.ampLine?.product;
  if (!amp || v.receiver) return [];
  return [
    issue(
      "amplifier-no-receiver",
      "error",
      "Amplifier needs a receiver or processor",
      `The ${amp.name} is a power amplifier: it has no HDMI inputs and doesn't decode surround sound. Feed it from the pre-outs of a receiver or processor${v.soundbar ? `; the ${v.soundbar.name} can't drive it` : ""}.`,
      { slots: ["amplifier"], products: [amp, v.soundbar], guide: "external-amplifiers" },
    ),
  ];
}

// ---------------------------------------------------------------------------
// Impedance, power, sensitivity
// ---------------------------------------------------------------------------

export function speakerImpedance(v: BuildView): Issue[] {
  const r = v.receiver;
  if (!r || v.isProcessor) return [];
  const minZ = num(r, "minImpedanceOhms");
  if (minZ === null) {
    // No rating for the receiver: still flag 4 ohm speakers, the load budget receivers struggle with.
    const lowLines = v.speakerLines.filter((l) => (num(l.product, "impedanceOhms") ?? Infinity) < 6);
    if (lowLines.length === 0) return [];
    const lowProducts = lowLines.map((l) => l.product);
    const lowZ = Math.min(...lowLines.map((l) => num(l.product, "impedanceOhms")!));
    return [
      issue(
        "impedance",
        lowZ < 4 ? "warning" : "note",
        `Check the receiver can drive ${fmt(lowZ)} ohm speakers`,
        lowZ < 4
          ? `The ${names(lowProducts)} ${lowProducts.length === 1 ? "is" : "are"} rated ${fmt(lowZ)} ohms nominal. Receivers are rarely rated below 4 ohms, and loads under that are meant for all-in-one systems' own amplifiers, so choose speakers rated 4 ohms or more.`
          : `The ${names(lowProducts)} ${lowProducts.length === 1 ? "is" : "are"} rated ${fmt(lowZ)} ohms nominal, and we have no minimum impedance rating for the ${r.name}. Many receivers are rated for 6 ohms and run hot into 4 ohm loads when pushed, so check its manual before you buy.`,
        { slots: ["receiver", ...slotsOf(v, ...lowProducts)], products: [r, ...lowProducts], guide: "speaker-impedance" },
      ),
    ];
  }
  const known = v.speakerLines.filter((l) => num(l.product, "impedanceOhms") !== null);
  if (known.length === 0) return [];
  const low = known.filter((l) => num(l.product, "impedanceOhms")! < minZ);
  if (low.length === 0) {
    const unknown = v.speakerLines.filter((l) => num(l.product, "impedanceOhms") === null).map((l) => l.product);
    const checked = known.map((l) => l.product);
    const who = unknown.length === 0 ? "Every speaker is" : `The ${names(checked)} ${checked.length === 1 ? "is" : "are"}`;
    const gap =
      unknown.length === 0
        ? ""
        : ` We have no impedance rating for the ${names(unknown)}; check ${unknown.length === 1 ? "its" : "their"} spec sheet.`;
    return [
      issue(
        "impedance",
        "ok",
        unknown.length === 0 ? "Speaker impedance suits the receiver" : "Rated speakers suit the receiver",
        `${who} rated ${fmt(minZ)} ohms or higher, within what the ${r.name} is rated to drive.${gap}`,
        { slots: slotsOf(v, ...checked), products: [r], guide: "speaker-impedance" },
      ),
    ];
  }
  const lowZ = Math.min(...low.map((l) => num(l.product, "impedanceOhms")!));
  const amp = v.ampLine?.product;
  const ampFor4 = amp && num(amp, "wattsPerChannel4") !== null && bool(r, "preOuts") === true;
  const lowProducts = low.map((l) => l.product);
  const inefficient = lowProducts.filter((p) => (num(p, "sensitivityDb") ?? Infinity) < LOW_SENSITIVITY_DB);
  const fix = `check the receiver manual for supported speaker loads${ampFor4 && lowZ === 4 ? `, or use the ${amp!.name}, which is rated into 4 ohms` : ""}`;
  const rated = `The lowest nominal impedance among ${names(lowProducts)} is ${fmt(lowZ)} ohms. The ${r.name} is rated down to ${fmt(minZ)} ohms.`;
  let detail: string;
  if (lowZ < 4) {
    detail = `${rated} Loads under 4 ohms can trigger receiver protection. Choose speakers within the receiver’s rated range.`;
  } else if (inefficient.length > 0) {
    const sens = Math.min(...inefficient.map((p) => num(p, "sensitivityDb")!));
    detail = `${rated} At ${fmt(sens)} dB sensitivity they also need more power for the same volume, a combination that can make it run hot or shut off at loud levels, so ${fix}.`;
  } else {
    detail = `${rated} Before pairing them, ${fix}.`;
  }
  return [
    issue(
      "impedance",
      "warning",
      `${fmt(lowZ)} ohm speakers on a ${fmt(minZ)} ohm receiver`,
      detail,
      { slots: ["receiver", ...slotsOf(v, ...lowProducts)], products: [r, ...lowProducts], guide: "speaker-impedance" },
    ),
  ];
}

/** The device and its watts per channel driving passive speakers. */
function drivingPower(v: BuildView): { device: Product; watts: number } | null {
  const r = v.receiver;
  if (!r) return null;
  if (v.isProcessor) {
    const amp = v.ampLine?.product;
    const w = num(amp, "wattsPerChannel8");
    return amp && w !== null ? { device: amp, watts: w } : null;
  }
  const w = num(r, "wattsPerChannel");
  return w === null ? null : { device: r, watts: w };
}

export function speakerPower(v: BuildView): Issue[] {
  const drive = drivingPower(v);
  if (!drive) return [];
  const { device, watts } = drive;
  const out: Issue[] = [];
  const under = v.speakerLines.filter((l) => {
    const min = num(l.product, "powerMinW");
    return min !== null && min > watts;
  });
  if (under.length > 0) {
    const ps = under.map((l) => l.product);
    const min = Math.max(...ps.map((p) => num(p, "powerMinW")!));
    const amp = v.ampLine?.product;
    const ampW = num(amp, "wattsPerChannel8");
    const ampHelps = amp && device !== amp && ampW !== null && ampW >= min && bool(v.receiver, "preOuts") === true;
    // A maker's suggested amp range is advice, not a requirement: at normal levels speakers draw a
    // few watts. Real shortfalls show up in the headroom check, which uses sensitivity and distance.
    out.push(
      issue(
        "speaker-power-low",
        "note",
        "Below the speakers' suggested power",
        `The ${names(ps)} ${ps.length === 1 ? "lists" : "list"} ${fmt(min)} W as the lowest suggested amplifier power; the ${device.name} is rated ${fmt(watts)} W per channel. That's a suggestion rather than a requirement, since everyday listening uses only a few watts. If you play near reference level and it starts to sound strained, ${ampHelps ? `drive them from the ${amp!.name} (${fmt(ampW!)} W)` : "add an external amplifier"}.`,
        { slots: [...slotsOf(v, device), ...slotsOf(v, ...ps)], products: [device, ...ps], guide: "external-amplifiers" },
      ),
    );
  }
  return out;
}

export function frontHeadroom(v: BuildView): Issue[] {
  const room = v.room;
  const front = v.first("front");
  const drive = drivingPower(v);
  if (!room || !front || !drive || !(room.seatDistanceFt > 0)) return [];
  const sens = num(front, "sensitivityDb");
  if (sens === null) return [];
  const amp = v.ampLine?.product;
  const ampW = bool(v.receiver, "preOuts") === true || v.isProcessor ? num(amp, "wattsPerChannel8") : null;
  const watts = Math.max(drive.watts, ampW ?? 0);
  const peak = peakSplDb(sens, watts, room.seatDistanceFt);
  if (peak >= HEADROOM_FLOOR_DB) return [];
  const volume = room.widthFt * room.lengthFt * room.heightFt;
  return [
    issue(
      "front-headroom",
      "note",
      "Fronts may run short of headroom",
      `In your ${fmt(volume, 0)} cu ft room at ${fmt(room.seatDistanceFt)} ft, a pair of ${front.name} (${fmt(sens)} dB) on ${fmt(watts)} W reach about ${fmt(peak, 0)} dB peaks; movie peaks run to 105 dB at reference. More sensitive speakers or an external amplifier close the gap.`,
      { slots: ["front", ...slotsOf(v, drive.device)], products: [front, drive.device], guide: "external-amplifiers" },
    ),
  ];
}

// ---------------------------------------------------------------------------
// Subwoofers
// ---------------------------------------------------------------------------

export function subwoofers(v: BuildView): Issue[] {
  const out: Issue[] = [];
  const subProducts = v.subs.map((l) => l.product);
  const subNoun = (n: number) => plural(n, "subwoofer");

  if (v.soundbarMode && v.soundbar && v.subCount > 0) {
    const sb = v.soundbar;
    const foreign = subProducts.filter((p) => p.brand !== sb.brand);
    if (foreign.length > 0) {
      out.push(
        issue(
          "soundbar-sub-brand",
          "warning",
          "Soundbar may not connect to this subwoofer",
          `Soundbars usually pair only with their maker's wireless subwoofer, and the ${names(foreign)} ${foreign.length === 1 ? "isn't" : "aren't"} from ${sb.brand}. Check that the ${sb.name} has a subwoofer output before buying.`,
          { slots: ["soundbar", "subwoofer"], products: [sb, ...foreign], guide: "soundbar-vs-receiver" },
        ),
      );
    } else if (bool(sb, "subIncluded") === true) {
      out.push(
        issue(
          "soundbar-sub-included",
          "note",
          "Soundbar already includes a subwoofer",
          `The ${sb.name} comes with its own subwoofer. Check that it pairs with the ${names(subProducts)} as a second sub before buying.`,
          { slots: ["soundbar", "subwoofer"], products: [sb, ...subProducts], guide: "subwoofer-placement" },
        ),
      );
    }
    return out;
  }

  const r = v.receiver;
  if (r && v.subCount > 0) {
    const outs = num(r, "subOutputs");
    if (outs !== null) {
      if (outs === 0) {
        out.push(
          issue(
            "sub-outputs",
            "warning",
            "Receiver has no subwoofer output",
            `The ${r.name} lists no subwoofer output for the ${names(subProducts)}. Connect through speaker-level inputs on the sub, or choose a receiver with a sub out.`,
            { slots: ["receiver", "subwoofer"], products: [r, ...subProducts], guide: "subwoofer-placement" },
          ),
        );
      } else if (v.subCount > outs) {
        out.push(
          issue(
            "sub-outputs",
            "note",
            `${subNoun(v.subCount)} on ${plural(outs, "sub output")}`,
            `The ${r.name} has ${plural(outs, "subwoofer output")} for ${v.subCount} subs. Split ${outs === 1 ? "it" : "them"} with a Y-cable; split subs share one signal, so you lose separate level, distance and EQ per sub.`,
            { slots: ["receiver", "subwoofer"], products: [r, ...subProducts], guide: "subwoofer-placement" },
          ),
        );
      } else {
        out.push(
          issue(
            "sub-outputs",
            "ok",
            `${subNoun(v.subCount)} on ${plural(outs, "sub output")}`,
            v.subCount === 1
              ? `The ${r.name} has a subwoofer output for the ${names(subProducts)}.`
              : `The ${r.name} has an output for each subwoofer, so none need a splitter. Some receivers send the same signal to every sub output; check whether yours sets level and distance per sub.`,
            { slots: ["receiver", "subwoofer"], products: [r, ...subProducts], guide: "subwoofer-placement" },
          ),
        );
      }
    }
  }

  // A receiver with no speakers yet gets one "No speakers" warning, not a sub warning on top.
  if (!v.soundbarMode && v.layout && v.layout.subs > 0 && v.speakerCount > 0) {
    const L = v.layoutStr;
    if (v.subCount === 0) {
      const front = v.first("front");
      const towers = str(front, "role") === "tower";
      const low = num(front, "freqLowHz");
      out.push(
        issue(
          "layout-sub-missing",
          towers ? "note" : "warning",
          "No subwoofer",
          `Your ${L} layout has a subwoofer channel. Without one the receiver sends bass to the fronts${towers && front ? `; the ${front.name} towers reach ${low !== null ? `${fmt(low, 0)} Hz` : "fairly low"}, but explosions and the low end of scores need a sub` : ", and bookshelf speakers can't reproduce the low end of movies"}.`,
          { slots: ["subwoofer"], products: [], guide: "subwoofer-placement" },
        ),
      );
    } else if (v.subCount < v.layout.subs) {
      out.push(
        issue(
          "layout-sub-short",
          "note",
          `${v.subCount} of ${v.layout.subs} subwoofers`,
          `Your ${L} layout calls for ${v.layout.subs} subs and the build has ${v.subCount}. A second sub smooths bass across seats; add one, or switch to ${layoutString(v.layout.bed, v.subCount, v.layout.heights)}.`,
          { slots: ["subwoofer"], products: subProducts, guide: "subwoofer-placement" },
        ),
      );
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Layout gaps and missing pieces
// ---------------------------------------------------------------------------

const SLOT_NOUN: Record<SpeakerSlot, [string, string]> = {
  front: ["front speaker", "front speakers"],
  center: ["center speaker", "center speakers"],
  surround: ["surround", "surrounds"],
  rear: ["rear surround", "rear surrounds"],
  height: ["height speaker", "height speakers"],
};

export function layoutGaps(v: BuildView): Issue[] {
  if (v.soundbarMode) return [];
  if (!v.layout || !v.need) {
    if (v.speakerCount === 0 && !v.receiver) return [];
    return [
      issue(
        "layout-invalid",
        "note",
        "Pick a speaker layout",
        `"${v.layoutStr}" isn't a layout we recognize, so channel checks are off. Choose one like 5.1, 7.1 or 7.1.4.`,
        { slots: [], products: [], guide: "receiver-channels" },
      ),
    ];
  }
  // Only check the layout once there are speakers: a receiver alone gets one "No speakers"
  // warning (missingEssentials), not a gap per position on top.
  if (v.speakerCount === 0) return [];
  const L = v.layoutStr;
  const { bed, subs, heights } = v.layout;
  const out: Issue[] = [];
  const slots: SpeakerSlot[] = ["front", "center", "surround", "rear", "height"];
  let gaps = 0;
  for (const slot of slots) {
    const need = v.need[slot];
    const have = v.qty(slot);
    const [one, many] = SLOT_NOUN[slot];
    const products = v.lines.filter((l) => l.slot === slot).map((l) => l.product);
    if (slot === "height" && v.builtInHeights > 0) {
      const { issue: found, gap } = builtInHeightGap(v, v.layout, need, have, products);
      if (gap) gaps++;
      if (found) out.push(found);
    } else if (need > 0 && have === 0) {
      gaps++;
      out.push(issue(`layout-missing-${slot}`, "warning", `No ${slot === "center" ? one : many}`, missingDetail(slot, L, need, bed, subs, heights), {
        slots: [slot],
        products: [],
        guide: slot === "height" ? "atmos-heights" : slot === "center" ? "matching-speakers" : "receiver-channels",
      }));
    } else if (have < need) {
      gaps++;
      out.push(
        issue(
          `layout-short-${slot}`,
          "warning",
          `${have} of ${need} ${many}`,
          `Your ${L} layout needs ${need} ${many} and the build has ${have}. Raise the quantity of the ${names(products)} to ${need}.`,
          { slots: [slot], products, guide: slot === "height" ? "atmos-heights" : "receiver-channels" },
        ),
      );
    } else if (have > need) {
      out.push(
        issue(
          `layout-extra-${slot}`,
          "note",
          need === 0 ? `${cap(many)} not used by ${L}` : `${have} ${many}, ${L} uses ${need}`,
          need === 0
            ? `${L} has no ${slot === "center" ? "center channel" : many}, so the receiver won't send the ${names(products)} any sound. Switch to a layout that uses them, or remove them.`
            : `${L} drives ${plural(need, one, many)}; the extra ${have - need} will stay silent. Lower the quantity or pick a bigger layout.`,
          { slots: [slot], products, guide: slot === "height" ? "atmos-heights" : "receiver-channels" },
        ),
      );
    }
  }
  if (gaps === 0) {
    out.push(
      issue(
        "layout-complete",
        "ok",
        `All ${v.channelsNeeded} speaker positions filled`,
        `The build has every speaker ${L} calls for.${v.builtInHeights > 0 && heights > 0 ? ` ${builtInCover(v, heights)}` : ""}`,
        { slots: slots.filter((s) => v.need![s] > 0 || (s === "height" && heights > 0)), products: [], guide: "receiver-channels" },
      ),
    );
  }
  return out;
}

/** "The up-firing drivers built into the RP-8263FA cover 2 of the 4 heights." */
function builtInCover(v: BuildView, heights: number): string {
  const covered = Math.min(v.builtInHeights, heights);
  return `The up-firing drivers built into the ${names(v.builtInHeightProducts)} cover ${covered === heights ? (heights === 2 ? "both" : `all ${heights}`) : `${covered} of the ${heights}`} heights.`;
}

/**
 * The height slot when the fronts, surrounds or rears have up-firing drivers in their tops. Each
 * of those speakers is one of the layout's heights, so `need` is only what is left.
 */
function builtInHeightGap(
  v: BuildView,
  layout: ParsedLayout,
  need: number,
  have: number,
  products: Product[],
): { issue: Issue | null; gap: boolean } {
  const L = v.layoutStr;
  const { bed, subs, heights } = layout;
  const builtIn = v.builtInHeights;
  const towers = names(v.builtInHeightProducts);
  const opts = { slots: ["height" as const], products: [...v.builtInHeightProducts, ...products], guide: "atmos-heights" as const };

  if (have < need) {
    const smaller = layoutString(bed, subs, builtIn - (builtIn % 2));
    const detail =
      have === 0
        ? `${builtInCover(v, heights)} Add ${need} more for ${L}, or switch to ${smaller}.`
        : `${builtInCover(v, heights)} ${L} needs ${need} more and the build has ${have}. Raise the quantity of the ${names(products)} to ${need}.`;
    return {
      gap: true,
      issue: issue(
        have === 0 ? "layout-missing-height" : "layout-short-height",
        "warning",
        `${Math.min(builtIn, heights) + have} of ${heights} height speakers`,
        detail,
        { ...opts, products },
      ),
    };
  }

  const total = builtIn + have;
  if (total <= heights) return { gap: false, issue: null };
  if (heights === 0) {
    const detail =
      have > 0
        ? `${L} has no heights, so the ${names(products)} and the up-firing drivers built into the ${towers} will stay silent. Switch to a layout with heights to use them.`
        : `The ${towers} ${v.builtInHeightProducts.length === 1 ? "has" : "have"} up-firing Atmos drivers built in, and ${L} leaves them silent. The rest of the speaker plays as normal. Switch to ${layoutString(bed, subs, Math.max(2, builtIn - (builtIn % 2)))} to use them, if the receiver has ${plural(builtIn, "channel")} to spare.`;
    return { gap: false, issue: issue("layout-extra-height", "note", `Height drivers not used by ${L}`, detail, opts) };
  }
  const extra = total - heights;
  const fix =
    have === 0
      ? `The other ${extra} will stay silent. Pick a layout with more heights to use them.`
      : need === 0
        ? `You don't need the ${names(products)}. Remove ${have === 1 ? "it" : "them"}, or pick a layout with more heights.`
        : `You need ${need} of the ${names(products)}, not ${have}. Lower the quantity, or pick a layout with more heights.`;
  return {
    gap: false,
    issue: issue("layout-extra-height", "note", `${total} height speakers, ${L} uses ${heights}`, `${builtInCover(v, heights)} ${fix}`, opts),
  };
}

function missingDetail(slot: SpeakerSlot, L: string, need: number, bed: number, subs: number, heights: number): string {
  switch (slot) {
    case "front":
      return `Every layout starts with a left and right pair. Add towers or bookshelf speakers.`;
    case "center":
      return `Your ${L} layout has a center channel, which carries most of the dialogue. Add a center speaker, ideally from the same series as your fronts.`;
    case "surround":
      return `Your ${L} layout puts ${need} surrounds beside or just behind the seats. Add a pair${bed === 5 ? `, or switch to ${layoutString(3, subs, heights)}` : ""}.`;
    case "rear":
      return `Your ${L} layout uses rear surrounds behind the seats. Add a pair, or switch to ${layoutString(bed - 2, subs, heights)}.`;
    case "height":
      return `Your ${L} layout needs ${need} height speakers for Atmos. Add in-ceiling speakers, height speakers or Atmos modules, or switch to ${layoutString(bed, subs, 0)}.`;
  }
}

/**
 * Surrounds in the ceiling of an Atmos layout. Dolby's guidelines put listener-level surrounds at
 * or a little above ear height so the heights sound clearly overhead; with both in the ceiling the
 * overhead effects lose that separation. Placement advice, so a note: it plays, just less well.
 */
export function ceilingSurrounds(v: BuildView): Issue[] {
  if (v.soundbarMode || !v.layout || v.layout.heights === 0) return [];
  const lines = v.speakerLines.filter((l) => (l.slot === "surround" || l.slot === "rear") && str(l.product, "role") === "in-ceiling");
  if (lines.length === 0) return [];
  const ps = lines.map((l) => l.product);
  return [
    issue(
      "ceiling-surrounds",
      "note",
      "Surrounds in the ceiling blur the heights",
      `The ${names(ps)} ${ps.length === 1 ? "is an in-ceiling speaker" : "are in-ceiling speakers"} in a ${v.layoutStr} layout. Dolby's setup guidelines put surrounds at or a little above ear level so the height speakers sound clearly above them. If you can, use wall-mounted or on-stand surrounds instead.`,
      { slots: unique(lines.map((l) => l.slot)), products: ps, guide: "atmos-heights" },
    ),
  ];
}

export function missingEssentials(v: BuildView): Issue[] {
  const out: Issue[] = [];
  if (v.lines.length === 0) return out;
  if (!v.display) {
    out.push(
      issue(
        "missing-display",
        "warning",
        "No display",
        v.screen ? `Add a projector for the ${v.screen.name}.` : "Add a TV, or a projector and a screen.",
        { slots: ["display"], products: [], guide: "screen-size-and-distance" },
      ),
    );
  }
  if (v.projector && !v.screen) {
    out.push(
      issue(
        "missing-screen",
        "note",
        "No screen",
        `The ${v.projector.name} can use a white wall to start, but a real screen gives a flatter, brighter, more even picture.`,
        { slots: ["screen"], products: [v.projector], guide: "screen-size-and-distance" },
      ),
    );
  }
  if (v.screen && v.tv) {
    out.push(
      issue(
        "screen-without-projector",
        "warning",
        "Screen without a projector",
        `The ${v.screen.name} is for a projector, but your display is the ${v.tv.name}. Remove the screen, or switch the display to a projector.`,
        { slots: ["screen", "display"], products: [v.screen, v.tv], guide: "screen-size-and-distance" },
      ),
    );
  }
  if (!v.receiver && !v.soundbar && v.speakerCount === 0 && v.subCount === 0 && !v.ampLine) {
    out.push(
      v.soundbarLayout
        ? issue("missing-audio", "warning", "No soundbar", "Your build is set up for a soundbar. Add one to get sound.", {
            slots: ["soundbar"],
            products: [],
            guide: "soundbar-vs-receiver",
          })
        : issue("missing-audio", "warning", "No sound system", "Add a receiver and speakers, or a soundbar.", {
            slots: ["receiver", "soundbar"],
            products: [],
            guide: "soundbar-vs-receiver",
          }),
    );
  }
  if (!v.receiver && !v.soundbar && v.speakerCount === 0 && v.subCount > 0) {
    const subs = v.subs.map((l) => l.product);
    out.push(
      issue(
        "missing-sub-driver",
        "warning",
        "Subwoofer needs a receiver or soundbar",
        `Nothing in the build sends a bass signal to the ${names(subs)}. Add ${v.soundbarLayout ? "a soundbar with a subwoofer output" : "a receiver with a sub output, or a soundbar that supports an external sub"}.`,
        { slots: [v.soundbarLayout ? "soundbar" : "receiver"], products: subs, guide: "subwoofer-placement" },
      ),
    );
  }
  // In a soundbar setup, leftover speakers without a soundbar get soundbarRules' single note.
  if (!v.receiver && !v.soundbar && v.speakerCount > 0 && !v.soundbarLayout) {
    const ps = v.speakerLines.map((l) => l.product);
    out.push(
      issue(
        "missing-receiver",
        "error",
        "Speakers need a receiver",
        `Passive speakers like the ${ps[0]!.name} need a receiver, or a processor plus amplifiers, to power them and decode surround sound.`,
        { slots: ["receiver"], products: ps, guide: "receiver-channels" },
      ),
    );
  }
  if (v.receiver && v.speakerCount === 0 && !v.soundbarLayout) {
    out.push(
      issue(
        "missing-speakers",
        "warning",
        "No speakers",
        `The ${v.receiver.name} needs speakers. Start with a front pair, a center and a subwoofer.`,
        { slots: ["front", "center"], products: [v.receiver], guide: "receiver-channels" },
      ),
    );
  }
  return out;
}

// ---------------------------------------------------------------------------
// Soundbar
// ---------------------------------------------------------------------------

export function soundbarRules(v: BuildView): Issue[] {
  const sb = v.soundbar;
  const out: Issue[] = [];
  if (v.soundbarLayout) {
    // Parts a soundbar setup doesn't use: a receiver, or speakers with no soundbar to pair with.
    // (Passive speakers next to a soundbar get the specific error below.)
    const leftoverSpeakers = sb ? [] : v.speakerLines.map((l) => l.product);
    if (v.receiver || leftoverSpeakers.length > 0) {
      const stray = [v.receiver, ...leftoverSpeakers];
      out.push(
        issue(
          "soundbar-layout-parts",
          "note",
          "Build is set up for a soundbar",
          "Your build is set up for a soundbar. Remove the receiver and speakers, or switch to a speaker layout.",
          { slots: slotsOf(v, ...stray), products: stray, guide: "soundbar-vs-receiver" },
        ),
      );
    }
  }
  if (!sb) return out;
  if (v.receiver && v.soundbarLayout) return out;
  if (v.receiver) {
    out.push(
      issue(
        "soundbar-and-receiver",
        "note",
        "Soundbar and receiver both in the build",
        `The ${sb.name} and the ${v.receiver.name} do the same job. Keep the soundbar for simplicity or the receiver for separate speakers; the checks here assume the receiver.`,
        { slots: ["soundbar", "receiver"], products: [sb, v.receiver], guide: "soundbar-vs-receiver" },
      ),
    );
    return out;
  }
  const foreign = v.speakerLines.filter((l) => l.product.brand !== sb.brand);
  const own = v.speakerLines.filter((l) => l.product.brand === sb.brand);
  if (foreign.length > 0) {
    const ps = foreign.map((l) => l.product);
    out.push(
      issue(
        "soundbar-passive-speakers",
        "error",
        "Soundbar can't power these speakers",
        `The ${sb.name} has no speaker outputs, so it can't drive the ${names(ps)}. Remove them, or replace the soundbar with a receiver.`,
        { slots: ["soundbar", ...slotsOf(v, ...ps)], products: [sb, ...ps], guide: "soundbar-vs-receiver" },
      ),
    );
  }
  if (own.length > 0) {
    const ps = own.map((l) => l.product);
    out.push(
      issue(
        "soundbar-own-speakers",
        "note",
        "Check the speakers pair with the soundbar",
        `The ${names(ps)} ${ps.length === 1 ? "is" : "are"} from ${sb.brand}; make sure ${ps.length === 1 ? "it pairs" : "they pair"} with the ${sb.name} as wireless surrounds.`,
        { slots: ["soundbar", ...slotsOf(v, ...ps)], products: [sb, ...ps], guide: "soundbar-vs-receiver" },
      ),
    );
  }
  return out;
}

// ---------------------------------------------------------------------------
// Timbre matching
// ---------------------------------------------------------------------------

export function timbreMatch(v: BuildView): Issue[] {
  if (v.soundbarMode) return [];
  const front = v.first("front");
  const center = v.first("center");
  if (!front || !center || front._id === center._id) {
    return [];
  }
  const slots = ["front", "center"] as const;
  if (front.brand !== center.brand) {
    return [
      issue(
        "timbre-front",
        "note",
        "Center and fronts from different brands",
        `The ${center.name} (${center.brand}) and ${front.name} (${front.brand}) will sound different as voices pan across the screen. A center from the same series as your fronts keeps the front stage seamless.`,
        { slots: [...slots], products: [front, center], guide: "matching-speakers" },
      ),
    ];
  }
  if (front.family && center.family && front.family !== center.family) {
    return [
      issue(
        "timbre-front",
        "note",
        "Center and fronts from different series",
        `The ${center.name} and ${front.name} are both ${front.brand} but from different series, with different tweeters and voicing. A center from the fronts' own series matches better.`,
        { slots: [...slots], products: [front, center], guide: "matching-speakers" },
      ),
    ];
  }
  return [
    issue(
      "timbre-front",
      "ok",
      "Front stage is timbre-matched",
      `The ${center.name} and ${front.name} come from the same ${front.family && center.family ? "series" : "brand"}, so voices stay consistent across the front.`,
      { slots: [...slots], products: [front, center], guide: "matching-speakers" },
    ),
  ];
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

