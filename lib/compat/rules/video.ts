/**
 * Video path rules: HDMI 2.1 for 4K120 sources, Dolby Vision, eARC and
 * HDMI input counts.
 */
import { bool, fmt, issue, list, names, num, plural, slotsOf, str, type BuildView } from "../context";
import type { Issue, Product } from "../types";

/** HDMI 2.1 ports on the display; projectors report a yes/no. */
function displayHdmi21Ports(d: Product): number | null {
  if (d.category === "tv") return num(d, "hdmi21Ports");
  const has = bool(d, "hdmi21");
  if (has === null) return null;
  return has ? Math.max(1, num(d, "hdmiPorts") ?? 1) : 0;
}

/** True when the display can show 4K120 on at least one input; null if unknown. */
function display4k120(d: Product): { ok: boolean | null; reason: string } {
  const ports = displayHdmi21Ports(d);
  const hz = num(d, "refreshHz");
  if (hz !== null && hz < 120) return { ok: false, reason: `tops out at ${fmt(hz, 0)} Hz` };
  if (ports === 0) return { ok: false, reason: "has no HDMI 2.1 inputs" };
  if (ports === null || hz === null) return { ok: null, reason: "" };
  return { ok: true, reason: "" };
}

export function hdmi21(v: BuildView): Issue[] {
  const d = v.display;
  if (!d) return [];
  const fast = v.sources.filter((l) => bool(l.product, "needsHdmi21") === true);
  if (fast.length === 0) return [];
  const n = fast.reduce((s, l) => s + l.qty, 0);
  const srcs = fast.map((l) => l.product);
  const srcNames = names(srcs);
  const verb = n === 1 ? "outputs" : "output";
  const guide = "hdmi-21-and-earc" as const;

  const cap = display4k120(d);
  if (cap.ok === false) {
    return [
      issue(
        "hdmi21-display",
        "warning",
        "Display can't show 4K at 120 Hz",
        `The ${srcNames} ${verb} 4K at 120 Hz with VRR, but the ${d.name} ${cap.reason}, so games will run at 4K60.`,
        { slots: ["display", "source"], products: [d, ...srcs], guide },
      ),
    ];
  }

  const r = v.receiver;
  if (r && !v.soundbarMode) {
    const r21 = num(r, "hdmi21Inputs");
    if (r21 === null) return [];
    if (r21 >= n) {
      if (cap.ok !== true) return [];
      return [
        issue(
          "hdmi21",
          "ok",
          `4K120 works for ${n === 1 ? srcs[0]!.name : plural(n, "source")}`,
          `The ${r.name} has ${plural(r21, "HDMI 2.1 input")} and the ${d.name} accepts 4K120, so the ${srcNames} can run at full frame rate through the receiver.`,
          { slots: ["receiver", "display", "source"], products: [r, d, ...srcs], guide },
        ),
      ];
    }
    const displayPorts = displayHdmi21Ports(d);
    const bypass =
      cap.ok === true && bool(d, "earc") === true && bool(r, "earc") === true && displayPorts !== null && displayPorts >= n - r21 + (r21 > 0 ? 1 : 0);
    const extra = n - r21;
    if (bypass) {
      return [
        issue(
          "hdmi21",
          "note",
          `Plug ${extra === 1 ? "a console" : `${extra} consoles`} into the display`,
          `The ${r.name} has ${plural(r21, "HDMI 2.1 input")} for ${n} sources that output 4K120. Plug ${extra === 1 ? "one" : extra} into the ${d.name} and send sound back to the receiver over eARC.`,
          { slots: ["receiver", "display", "source"], products: [r, d, ...srcs], guide },
        ),
      ];
    }
    return [
      issue(
        "hdmi21",
        "warning",
        `Receiver has ${plural(r21, "HDMI 2.1 input")} for ${plural(n, "source")} at 4K120`,
        `The ${srcNames} ${verb} 4K120, but the ${r.name} has ${r21 === 0 ? "no HDMI 2.1 inputs" : `only ${plural(r21, "HDMI 2.1 input")}`}, so ${n - r21 === 1 ? "one" : n - r21} will be limited to 4K60 through it. Choose a receiver with more HDMI 2.1 inputs, or plug the console into a display with eARC.`,
        { slots: ["receiver", "source"], products: [r, ...srcs], guide },
      ),
    ];
  }

  // No receiver: sources plug into the display.
  const ports = displayHdmi21Ports(d);
  if (ports === null || cap.ok !== true) return [];
  if (ports < n && d.category === "tv") {
    return [
      issue(
        "hdmi21",
        "warning",
        `Display has ${plural(ports, "HDMI 2.1 port")} for ${n} sources at 4K120`,
        `The ${d.name} has ${plural(ports, "HDMI 2.1 port")}, so one of the ${srcNames} will be limited to 4K60. Swap cables when you switch, or choose a display with more HDMI 2.1 ports.`,
        { slots: ["display", "source"], products: [d, ...srcs], guide },
      ),
    ];
  }
  return [
    issue(
      "hdmi21",
      "ok",
      `4K120 works for ${n === 1 ? srcs[0]!.name : plural(n, "source")}`,
      `The ${d.name} accepts 4K at 120 Hz${d.category === "tv" ? ` on ${plural(ports, "HDMI 2.1 port")}` : ""}, so the ${srcNames} can run at full frame rate.`,
      { slots: ["display", "source"], products: [d, ...srcs], guide },
    ),
  ];
}

export function dolbyVision(v: BuildView): Issue[] {
  const d = v.display;
  if (!d) return [];
  const hdr = list(d, "hdr");
  if (hdr === null) return [];
  const dv = v.sources.filter((l) => list(l.product, "hdr")?.includes("Dolby Vision")).map((l) => l.product);
  if (dv.length === 0) return [];
  if (hdr.includes("Dolby Vision")) {
    return [
      issue(
        "dolby-vision",
        "ok",
        "Dolby Vision plays end to end",
        `The ${d.name} supports Dolby Vision from the ${names(dv)}.`,
        { slots: ["display", "source"], products: [d, ...dv], guide: "dolby-vision" },
      ),
    ];
  }
  // A note, never a warning: streaming apps and discs carry an HDR10 (or SDR) version, so the
  // picture still plays; the display just loses Dolby Vision's scene-by-scene tone mapping.
  const fallback = hdr.includes("HDR10") || hdr.includes("HDR10+") ? "HDR10" : "SDR";
  // Media-server playback (Plex and the like) on a streamer is the known exception: Dolby Vision
  // profile 5 files have no HDR10 base layer, so a non-DV display can show them in wrong colors.
  const streamers = dv.filter((p) => str(p, "kind") === "Streamer");
  const localFiles =
    streamers.length > 0
      ? ` Streaming apps handle this for you. Your own media files are the exception: Dolby Vision files in profile 5, common in web downloads, have no ${fallback} layer and can play in wrong colors, so pick ${fallback} or profile 8 versions for media servers like Plex.`
      : "";
  return [
    issue(
      "dolby-vision",
      "note",
      "Display doesn't support Dolby Vision",
      `The ${names(dv)} ${dv.length === 1 ? "plays" : "play"} Dolby Vision, but the ${d.name} doesn't, so that content falls back to ${fallback}.${localFiles}`,
      { slots: ["display", "source"], products: [d, ...dv], guide: "dolby-vision" },
    ),
  ];
}

/** Sound from the display back to a receiver or soundbar. */
export function earc(v: BuildView): Issue[] {
  const d = v.display;
  const dev = v.receiver ?? v.soundbar;
  if (!d || !dev) return [];
  const displayApps = d.category === "tv" ? str(d, "os") !== null : bool(d, "smart") === true;
  // Sources that end up plugged into the display.
  const viaDisplay =
    v.soundbarMode && v.soundbar
      ? v.sources.filter(() => (num(v.soundbar, "hdmiInputs") ?? 0) === 0).map((l) => l.product)
      : [];
  if (!displayApps && viaDisplay.length === 0) return [];
  const dEarc = bool(d, "earc");
  const devEarc = bool(dev, "earc");
  const devWord = dev === v.soundbar ? "soundbar" : "receiver";
  const slots = [...slotsOf(v, d, dev)];
  if (dEarc === true && devEarc === true) {
    return [
      issue(
        "earc",
        "ok",
        `eARC between display and ${devWord}`,
        `The ${d.name} and ${dev.name} both have eARC, so ${viaDisplay.length > 0 ? `the ${names(viaDisplay)} and ` : ""}TV apps can send lossless Dolby Atmos to the ${devWord}.`,
        { slots, products: [d, dev], guide: "hdmi-21-and-earc" },
      ),
    ];
  }
  if (dEarc !== false && devEarc !== false) return [];
  const lacking = dEarc === false ? d : dev;
  const lossless = viaDisplay.filter((p) => str(p, "kind") === "Disc Player" || str(p, "kind") === "Console");
  return [
    issue(
      "earc",
      lossless.length > 0 ? "warning" : "note",
      `No eARC between display and ${devWord}`,
      lossless.length > 0
        ? `The ${lacking.name} lacks eARC, so the ${names(lossless)} plugged into the display can only pass compressed Dolby Digital Plus to the ${dev.name}; lossless TrueHD Atmos and multichannel PCM need eARC.`
        : `The ${lacking.name} lacks eARC, so TV apps send compressed Dolby Digital Plus to the ${dev.name}. Streaming Atmos still works; plug disc players and consoles into the ${devWord} for lossless audio.`,
      { slots, products: [d, dev, ...lossless], guide: "hdmi-21-and-earc" },
    ),
  ];
}

export function hdmiInputs(v: BuildView): Issue[] {
  if (v.sourceCount === 0) return [];
  const srcs = v.sources.map((l) => l.product);
  const r = v.receiver;
  if (r && !v.soundbarMode) {
    const inputs = num(r, "hdmiInputs");
    if (inputs === null || inputs >= v.sourceCount) return [];
    return [
      issue(
        "hdmi-inputs",
        "warning",
        `${plural(v.sourceCount, "source")} for ${plural(inputs, "HDMI input")}`,
        `The ${r.name} has ${plural(inputs, "HDMI input")} for ${v.sourceCount} sources. Plug the rest into the ${v.display?.name ?? "display"}${bool(v.display, "earc") === true ? " and use eARC for sound" : ""}, or add an HDMI switch.`,
        { slots: ["receiver", "source"], products: [r, ...srcs], guide: "hdmi-21-and-earc" },
      ),
    ];
  }
  const d = v.display;
  if (!d) return [];
  const ports = num(d, "hdmiPorts");
  if (ports === null) return [];
  const sbInputs = v.soundbar ? (num(v.soundbar, "hdmiInputs") ?? 0) : 0;
  const usable = ports - (v.soundbar ? 1 : 0);
  if (usable + sbInputs >= v.sourceCount) return [];
  return [
    issue(
      "hdmi-inputs",
      "warning",
      `${plural(v.sourceCount, "source")} for ${plural(Math.max(usable + sbInputs, 0), "free HDMI input")}`,
      `The ${d.name} has ${plural(ports, "HDMI port")}${v.soundbar ? `, one of them taken by the ${v.soundbar.name}` : ""}, leaving ${Math.max(usable + sbInputs, 0)} for ${v.sourceCount} sources. Add an HDMI switch or drop a source.`,
      { slots: ["display", "source", ...(v.soundbar ? (["soundbar"] as const) : [])], products: [d, v.soundbar, ...srcs], guide: "hdmi-21-and-earc" },
    ),
  ];
}
