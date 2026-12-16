/**
 * Realistic product fixtures for the compat tests (shapes from
 * docs/catalog-spec.md, values from data/catalog). Test-only.
 */
import type { Category, Slot } from "../catalog/types";
import type { BuildContext, BuildLine, Product, Room } from "./types";

let n = 0;
function make(category: Category, brand: string, name: string, family: string | null, price: number | null, specs: Record<string, unknown>): Product {
  n++;
  return { _id: `p${n}_${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, category, brand, name, family, msrp: price, bestPrice: price, specs };
}

export function with_(p: Product, specs: Record<string, unknown>, extra: Partial<Product> = {}): Product {
  n++;
  return { ...p, ...extra, _id: `${p._id}_v${n}`, specs: { ...p.specs, ...specs } };
}

// --- Displays -------------------------------------------------------------

export const lgC6_65 = make("tv", "LG", 'LG C6 OLED 65"', "lg-c6-oled", 2699, {
  sizeIn: 65, panel: "OLED", resolution: "4K", refreshHz: 120, hdmiPorts: 4, hdmi21Ports: 4, earc: true,
  hdr: ["Dolby Vision", "HDR10", "HLG"], vrr: true, peakBrightnessNits: null, os: "webOS 26", widthIn: 56.7, heightIn: 32.5, weightLbs: 36.6,
});
export const samsungQ60_55 = make("tv", "Samsung", 'Samsung Q60D 55"', "samsung-q60d", 549, {
  sizeIn: 55, panel: "QLED", resolution: "4K", refreshHz: 60, hdmiPorts: 3, hdmi21Ports: 0, earc: false,
  hdr: ["HDR10", "HDR10+", "HLG"], vrr: false, peakBrightnessNits: null, os: "Tizen", widthIn: 48.4, heightIn: 27.9, weightLbs: 33,
});
export const sonyBravia85 = make("tv", "Sony", 'Sony Bravia 7 85"', "sony-bravia-7", 2999, {
  sizeIn: 85, panel: "Mini-LED", resolution: "4K", refreshHz: 120, hdmiPorts: 4, hdmi21Ports: 2, earc: true,
  hdr: ["Dolby Vision", "HDR10", "HLG"], vrr: true, peakBrightnessNits: null, os: "Google TV", widthIn: 74.6, heightIn: 42.8, weightLbs: 90,
});

export const epsonLs12000 = make("projector", "Epson", "Epson Pro Cinema LS12000", "epson-pro-cinema-ls", 5999, {
  tech: "3LCD", lightSource: "Laser", nativeResolution: "1080p", pixelShift4K: true, lumens: 2700, throwRatioMin: 1.35, throwRatioMax: 2.84,
  ust: false, lensShift: true, maxImageIn: 300, hdmiPorts: 2, hdmi21: true, earc: true, hdr: ["HDR10", "HDR10+", "HLG"], inputLagMs: null,
  refreshHz: 120, noiseDb: 30, smart: false, weightLbs: 28,
});
export const epsonLs800 = make("projector", "Epson", "Epson EpiqVision Ultra LS800", "epson-epiqvision-ultra", 2999, {
  tech: "3LCD", lightSource: "Laser", nativeResolution: "1080p", pixelShift4K: true, lumens: 4000, throwRatioMin: 0.16, throwRatioMax: 0.16,
  ust: true, lensShift: false, maxImageIn: 150, hdmiPorts: 3, hdmi21: false, earc: null, hdr: ["HDR10", "HLG"], inputLagMs: null,
  refreshHz: 120, noiseDb: 32, smart: true, weightLbs: 27.6,
});

export const matteWhite120 = make("screen", "Elite Screens", 'Elite Screens Evanesce 120"', "elite-evanesce", 899, {
  diagonalIn: 120, aspect: "16:9", gain: 1.1, material: "Matte White", type: "Motorized", acousticallyTransparent: false, ustCompatible: false, widthIn: 104.6, heightIn: 58.9,
});
export const clr100 = make("screen", "Elite Screens", 'Elite Screens Aeon CLR 3 100"', "elite-aeon-clr", 1299, {
  diagonalIn: 100, aspect: "16:9", gain: 0.6, material: "CLR/UST ALR", type: "Fixed Frame", acousticallyTransparent: false, ustCompatible: true, widthIn: 87.2, heightIn: 49,
});
export const alr120 = make("screen", "Silver Ticket", 'Silver Ticket Grey ALR 120"', "silver-ticket-alr", 499, {
  diagonalIn: 120, aspect: "16:9", gain: 1.0, material: "ALR", type: "Fixed Frame", acousticallyTransparent: false, ustCompatible: false, widthIn: null, heightIn: null,
});

// --- Receivers and amps ---------------------------------------------------

export const denonS980 = make("receiver", "Denon", "Denon AVR-S980H 7.2", "denon-avr-s", 949, {
  kind: "AVR", amplifiedChannels: 7, processingChannels: 7, wattsPerChannel: 90, minImpedanceOhms: 4, hdmiInputs: 6, hdmiOutputs: 2, hdmi21Inputs: 3,
  earc: true, eightK: true, atmos: true, dtsx: true, auro3d: null, imaxEnhanced: null, roomCorrection: "Audyssey MultEQ", subOutputs: 2, preOuts: false,
  zone2: true, streaming: ["HEOS"], widthIn: 17.1, heightIn: 6.6, depthIn: 13, weightLbs: 21,
});
export const denonX3800 = make("receiver", "Denon", "Denon AVR-X3800H 9.4", "denon-avr-x", 1699, {
  kind: "AVR", amplifiedChannels: 9, processingChannels: 11, wattsPerChannel: 105, minImpedanceOhms: 4, hdmiInputs: 6, hdmiOutputs: 3, hdmi21Inputs: 6,
  earc: true, eightK: true, atmos: true, dtsx: true, auro3d: true, imaxEnhanced: true, roomCorrection: "Audyssey MultEQ XT32", subOutputs: 4, preOuts: true,
  zone2: true, streaming: ["HEOS"], widthIn: 17.1, heightIn: 6.6, depthIn: 14.9, weightLbs: 27.6,
});
export const yamahaV6a = make("receiver", "Yamaha", "Yamaha RX-V6A", "yamaha-rx-v", 699, {
  kind: "AVR", amplifiedChannels: 7, processingChannels: 7, wattsPerChannel: 80, minImpedanceOhms: 6, hdmiInputs: 7, hdmiOutputs: 1, hdmi21Inputs: 1,
  earc: true, eightK: true, atmos: true, dtsx: true, auro3d: false, imaxEnhanced: false, roomCorrection: "YPAO", subOutputs: 1, preOuts: false,
  zone2: true, streaming: ["MusicCast"], widthIn: 17.1, heightIn: 6.5, depthIn: 14.9, weightLbs: 21,
});
export const marantzAv30 = make("receiver", "Marantz", "Marantz AV 30", "marantz-av", 2999, {
  kind: "Processor", amplifiedChannels: 0, processingChannels: 11, wattsPerChannel: null, minImpedanceOhms: null, hdmiInputs: 7, hdmiOutputs: 3, hdmi21Inputs: 7,
  earc: true, eightK: true, atmos: true, dtsx: true, auro3d: true, imaxEnhanced: true, roomCorrection: "Audyssey MultEQ XT32", subOutputs: 4, preOuts: true,
  zone2: true, streaming: ["HEOS"], widthIn: 17.4, heightIn: 4.1, depthIn: 14.9, weightLbs: 21,
});

export const emotivaA2 = make("amplifier", "Emotiva", "Emotiva BasX A2+ 2-Channel", "emotiva-basx", 499, {
  channels: 2, wattsPerChannel8: 125, wattsPerChannel4: 180, class: "AB", inputs: "RCA+XLR", widthIn: 17, heightIn: 4.25, depthIn: 15.5, weightLbs: 20,
});
export const emotivaA7 = make("amplifier", "Emotiva", "Emotiva BasX A7+ 7-Channel", "emotiva-basx", 999, {
  channels: 7, wattsPerChannel8: 90, wattsPerChannel4: 125, class: "AB", inputs: "RCA+XLR", widthIn: 17, heightIn: 4.25, depthIn: 15.5, weightLbs: 28,
});
export const monolith4 = make("amplifier", "Monolith", "Monolith M4250 4-Channel", "monolith-amp", 599, {
  channels: 4, wattsPerChannel8: 150, wattsPerChannel4: 250, class: "D", inputs: "RCA+XLR", widthIn: 17, heightIn: 3.5, depthIn: 14, weightLbs: 18,
});

// --- Speakers -------------------------------------------------------------

const spk = (brand: string, name: string, family: string | null, price: number, role: string, soldAs: "single" | "pair", z: number | null, sens: number | null, extra: Record<string, unknown> = {}) =>
  make("speaker", brand, name, family, price, {
    role, soldAs, impedanceOhms: z, sensitivityDb: sens, freqLowHz: 40, freqHighHz: 21000, powerMinW: null, powerMaxW: null, drivers: "6.5\" woofer, 1\" tweeter",
    widthIn: 9, heightIn: 40, depthIn: 14, weightLbs: 40, finishes: ["Black"], dolbyEnabled: false, ...extra,
  });

export const klipschR600f = spk("Klipsch", "Klipsch Reference R-600F", "klipsch-reference", 525, "tower", "single", 8, 96, { freqLowHz: 38, powerMaxW: 100, widthIn: 9.4 });
export const klipschR50c = spk("Klipsch", "Klipsch Reference R-50C", "klipsch-reference", 300, "center", "single", 8, 95, { powerMaxW: 100 });
export const klipschR41m = spk("Klipsch", "Klipsch Reference R-41M", "klipsch-reference", 200, "bookshelf", "pair", 8, 90, { powerMaxW: 50 });
export const klipschR40sa = spk("Klipsch", "Klipsch Reference R-40SA", "klipsch-reference", 400, "atmos-module", "pair", 8, 93, { dolbyEnabled: true });
export const svsPrimeTower = spk("SVS", "SVS Prime Tower", "svs-prime", 999, "tower", "pair", 8, 87, { powerMinW: 20, powerMaxW: 250, freqLowHz: 29 });
export const svsPrimeCenter = spk("SVS", "SVS Prime Center", "svs-prime", 499, "center", "single", 8, 86, { powerMinW: 20, powerMaxW: 200 });
export const svsUltraCenter = spk("SVS", "SVS Ultra Evolution Center", "svs-ultra-evolution", 1299, "center", "single", 6, 87, { powerMinW: 20, powerMaxW: 225 });
export const svsPrimeElevation = spk("SVS", "SVS Prime Elevation", "svs-prime", 399, "height", "pair", 8, 87, { powerMinW: 20, powerMaxW: 150 });
export const svsPrimeSat = spk("SVS", "SVS Prime Satellite", "svs-prime", 349, "bookshelf", "pair", 8, 85, { powerMinW: 20 });
export const polkRc80i = spk("Polk", "Polk RC80i", "polk-rc", 199, "in-ceiling", "pair", 8, 90, { powerMinW: 20, powerMaxW: 100 });
export const defTechD17 = spk("Definitive Technology", "Definitive Technology Dymension DM70", "definitive-technology-dymension", 1999, "tower", "single", 4, 90, { powerMinW: 50, powerMaxW: 300 });
export const lowSensBookshelf = spk("Polk", "Polk Reserve R100", "polk-reserve", 600, "bookshelf", "pair", 6, 84, { powerMinW: 30, powerMaxW: 200 });
export const hungryTower = spk("Wharfedale", "Wharfedale Aura 4", "wharfedale-aura", 3000, "tower", "pair", 8, 88, { powerMinW: 100, powerMaxW: 300 });

// --- Subs, soundbars, sources --------------------------------------------

export const svsSb1000 = make("subwoofer", "SVS", "SVS SB-1000 Pro", "svs-1000-pro", 600, {
  driverIn: 12, driverCount: 1, ampWattsRms: 325, ampWattsPeak: 820, enclosure: "Sealed", freqLowHz: 20, wireless: false, appControl: true, widthIn: 13, heightIn: 13.5, depthIn: 14.8, weightLbs: 26,
});
export const sonosSub = make("subwoofer", "Sonos", "Sonos Sub 4", "sonos-sub", 799, {
  driverIn: 6, driverCount: 2, ampWattsRms: 200, ampWattsPeak: null, enclosure: "Sealed", freqLowHz: 25, wireless: true, appControl: true, widthIn: 15.8, heightIn: 15.3, depthIn: 6.2, weightLbs: 36,
});
export const sonosArc = make("soundbar", "Sonos", "Sonos Arc Ultra", "sonos-arc", 1099, {
  channels: "9.1.4", atmos: true, dtsx: false, earc: true, hdmiInputs: 0, subIncluded: false, rearsIncluded: false, expandable: true, roomCorrection: true, widthIn: 46.4,
});

export const ps5 = make("source", "Sony", "PlayStation 5 Pro", "playstation-5", 699, {
  kind: "Console", maxResolution: "4K", maxRefreshHz: 120, needsHdmi21: true, hdr: ["HDR10"], atmos: false, dtsx: false, ethernet: true, os: null, uhdBluray: false, multiRegion: false,
});
export const xboxX = make("source", "Microsoft", "Xbox Series X", "xbox-series", 599, {
  kind: "Console", maxResolution: "4K", maxRefreshHz: 120, needsHdmi21: true, hdr: ["Dolby Vision", "HDR10"], atmos: true, dtsx: true, ethernet: true, os: null, uhdBluray: true, multiRegion: false,
});
export const appleTv = make("source", "Apple", "Apple TV 4K (3rd gen)", "apple-tv-4k", 149, {
  kind: "Streamer", maxResolution: "4K", maxRefreshHz: 60, needsHdmi21: false, hdr: ["Dolby Vision", "HDR10", "HDR10+", "HLG"], atmos: true, dtsx: false, ethernet: true, os: "tvOS", uhdBluray: false, multiRegion: false,
});
export const shieldPro = make("source", "Nvidia", "Nvidia Shield TV Pro", "nvidia-shield-tv", 299.99, {
  kind: "Streamer", maxResolution: "4K", maxRefreshHz: 60, needsHdmi21: false, hdr: ["Dolby Vision", "HDR10"], atmos: true, dtsx: true, ethernet: true, os: "Android TV 11", uhdBluray: false, multiRegion: false,
});
export const panasonicUb820 = make("source", "Panasonic", "Panasonic DP-UB820", "panasonic-ub", 499, {
  kind: "Disc Player", maxResolution: "4K", maxRefreshHz: 60, needsHdmi21: false, hdr: ["Dolby Vision", "HDR10", "HDR10+"], atmos: true, dtsx: true, ethernet: true, os: null, uhdBluray: true, multiRegion: false,
});

// --- Helpers --------------------------------------------------------------

export const line = (slot: Slot, product: Product, qty = 1): BuildLine => ({ slot, qty, product });

export const livingRoom: Room = { widthFt: 14, lengthFt: 18, heightFt: 8, seatDistanceFt: 10, rows: 1, seatsPerRow: 3 };

/** A clean, fully compatible 5.1.2 build. */
export function good512(): BuildContext {
  return {
    layout: "5.1.2",
    lines: [
      line("display", lgC6_65),
      line("receiver", denonS980),
      line("front", klipschR600f, 2),
      line("center", klipschR50c, 1),
      line("surround", klipschR41m, 2),
      line("height", klipschR40sa, 2),
      line("subwoofer", svsSb1000, 1),
      line("source", appleTv, 1),
    ],
  };
}

/** A clean 7.1.4 build on a 9-channel receiver plus a 2-channel amp. */
export function good714(): BuildContext {
  return {
    layout: "7.1.4",
    lines: [
      line("display", lgC6_65),
      line("receiver", denonX3800),
      line("amplifier", emotivaA2),
      line("front", svsPrimeTower, 2),
      line("center", svsPrimeCenter, 1),
      line("surround", svsPrimeSat, 2),
      line("rear", svsPrimeSat, 2),
      line("height", svsPrimeElevation, 4),
      line("subwoofer", svsSb1000, 1),
    ],
  };
}

export function replace(ctx: BuildContext, slot: Slot, product: Product | null, qty?: number): BuildContext {
  const old = ctx.lines.find((l) => l.slot === slot);
  const rest = ctx.lines.filter((l) => l.slot !== slot);
  if (!product) return { ...ctx, lines: rest };
  return { ...ctx, lines: [...rest, { slot, product, qty: qty ?? old?.qty ?? 1 }] };
}
