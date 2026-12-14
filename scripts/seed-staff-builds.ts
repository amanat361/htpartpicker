/**
 * Seed the staff picks: a handful of published builds owned by the system
 * user "HT Part Picker", so /builds has real, checked examples on day one.
 *
 *   bun scripts/seed-staff-builds.ts             # validate, then upsert into the dev deployment
 *   bun scripts/seed-staff-builds.ts --dry-run   # validate and print the compat report only
 *   bun scripts/seed-staff-builds.ts --prod      # target the production deployment
 *
 * Every build is checked with the compat engine (lib/compat evaluateBuild)
 * against data/catalog before anything is written: a build with an error
 * stops the seed. Warnings and notes are printed for review.
 *
 * Writes go through the internal `community:seedStaffBuilds` mutation via
 * `bunx convex run` (the CLI's own credentials). It is idempotent: builds are
 * matched by title, so re-running updates parts and descriptions in place.
 * No votes, comments or other activity are created.
 */
import { evaluateBuild, summarizeBuild, type BuildContext, type Product } from "../lib/compat";
import { computeBestPrice, SLOTS, type Slot } from "../lib/catalog/types";
import { loadCatalog } from "./catalog-files";

export type StaffBuild = {
  title: string;
  layout: string;
  description: string;
  room?: {
    widthFt: number;
    lengthFt: number;
    heightFt: number;
    seatDistanceFt: number;
    rows: number;
    seatsPerRow: number;
  };
  items: { slot: Slot; slug: string; qty: number }[];
};

export const STAFF_BUILDS: StaffBuild[] = [
  {
    title: "First apartment 3.1 under $2,000",
    layout: "3.1",
    description:
      "A real step up from TV speakers without taking over the room. The center channel carries dialogue so you stop riding the volume, and the 10 inch sub fills in what the bookshelves can't. Streaming runs on the TV's built-in Google TV. The Yamaha has two spare channels, so surrounds can come later without replacing anything.",
    items: [
      { slot: "display", slug: "tcl-qm6k-65", qty: 1 },
      { slot: "receiver", slug: "yamaha-rx-v4a", qty: 1 },
      { slot: "front", slug: "polk-monitor-xt20", qty: 2 },
      { slot: "center", slug: "polk-monitor-xt30", qty: 1 },
      { slot: "subwoofer", slug: "elac-debut-2-s10-2", qty: 1 },
    ],
  },
  {
    title: "Tidy living room soundbar",
    layout: "soundbar",
    description:
      "One box under the TV, one sub, and wireless rears, with nothing to run across the floor. The Q990F decodes Atmos and DTS:X from the TV over eARC, and the up-firing drivers work best under a flat ceiling around 8 to 9 feet. Pick this when the room has to stay a living room.",
    items: [
      { slot: "display", slug: "samsung-s90f-oled-65", qty: 1 },
      { slot: "soundbar", slug: "samsung-hw-q990f", qty: 1 },
      { slot: "source", slug: "apple-tv-4k-4th-gen-128gb", qty: 1 },
    ],
  },
  {
    title: "Music-first 2.1 towers",
    layout: "2.1",
    description:
      "Built for listening first and movies second. A pair of KEF Q11 Meta towers with the Anthem's ARC Genesis room correction, and a REL sub that blends under the towers instead of announcing itself. The towers are 4 ohm speakers, so pick a receiver rated for 4 ohm loads, as the Anthem is.",
    items: [
      { slot: "display", slug: "sony-bravia-8-ii-55", qty: 1 },
      { slot: "receiver", slug: "anthem-mrx-540-8k", qty: 1 },
      { slot: "front", slug: "kef-q11-meta", qty: 2 },
      { slot: "subwoofer", slug: "rel-t-9x", qty: 1 },
      { slot: "source", slug: "apple-tv-4k-4th-gen-128gb", qty: 1 },
    ],
  },
  {
    title: "Gaming den 5.1.2 with HDMI 2.1",
    layout: "5.1.2",
    description:
      "4K at 120 Hz with VRR from both consoles, routed through the receiver. The Denon X3800H has six HDMI 2.1 inputs, so both consoles keep their full signal and the TV gets one cable. A matched Polk Signature Elite set with Atmos modules on top of the towers keeps it all on ear-level stands: no ceiling holes.",
    items: [
      { slot: "display", slug: "lg-c6-oled-65", qty: 1 },
      { slot: "receiver", slug: "denon-avr-x3800h", qty: 1 },
      { slot: "front", slug: "polk-signature-elite-es55", qty: 2 },
      { slot: "center", slug: "polk-es35", qty: 1 },
      { slot: "surround", slug: "polk-signature-elite-es20", qty: 2 },
      { slot: "height", slug: "polk-es90", qty: 2 },
      { slot: "subwoofer", slug: "svs-pb-1000-pro", qty: 1 },
      { slot: "source", slug: "sony-playstation-5-pro", qty: 1 },
      { slot: "source", slug: "microsoft-xbox-series-x", qty: 1 },
    ],
  },
  {
    title: "Bright-room UST 5.1",
    layout: "5.1",
    description:
      "A 100 inch picture in a room with windows. The Hisense PX3 Pro sits on a console a few inches from the wall, and the ceiling light rejecting screen keeps blacks from washing out with the lights on. Klipsch Reference Premiere speakers are efficient enough that the Denon never strains.",
    items: [
      { slot: "display", slug: "hisense-px3-pro", qty: 1 },
      { slot: "screen", slug: "vividstorm-vsdstust100h", qty: 1 },
      { slot: "receiver", slug: "denon-avr-x2800h", qty: 1 },
      { slot: "front", slug: "klipsch-reference-premiere-rp-6203f", qty: 2 },
      { slot: "center", slug: "klipsch-rp-5203c", qty: 1 },
      { slot: "surround", slug: "klipsch-rp-502s-ii", qty: 2 },
      { slot: "subwoofer", slug: "klipsch-rp-1200sw", qty: 1 },
      { slot: "source", slug: "apple-tv-4k-4th-gen-128gb", qty: 1 },
    ],
  },
  {
    title: "Family room 7.1.4 on a 77 inch OLED",
    layout: "7.1.4",
    description:
      "The full Dolby Atmos layout without a dedicated room. Side surrounds sit just behind the couch at 90 to 110 degrees, rears at 135 to 150, and four Atmos modules ride on the front towers and rear speakers. The Onkyo powers all eleven channels by itself, so there is no separate amp to fit.",
    items: [
      { slot: "display", slug: "lg-g6-oled-77", qty: 1 },
      { slot: "receiver", slug: "onkyo-tx-rz70", qty: 1 },
      { slot: "front", slug: "elac-debut-3-df63", qty: 2 },
      { slot: "center", slug: "elac-debut-3-dc53", qty: 1 },
      { slot: "surround", slug: "elac-debut-3-db53", qty: 2 },
      { slot: "rear", slug: "elac-debut-3-db53", qty: 2 },
      { slot: "height", slug: "elac-debut-3-da43", qty: 4 },
      { slot: "subwoofer", slug: "svs-sb-3000-revolution", qty: 1 },
      { slot: "source", slug: "panasonic-dp-ub820", qty: 1 },
      { slot: "source", slug: "apple-tv-4k-4th-gen-128gb", qty: 1 },
    ],
  },
  {
    title: "Dedicated 7.2.4 projector room",
    layout: "7.2.4",
    description:
      "A light-controlled room built around a native 4K JVC. A 120 inch screen at 12 feet fills about 40 degrees of view, inside the THX range. The Denon X6800H drives all eleven channels, with four Prime Elevations at 45 degrees and two ported subs at the front and rear wall midpoints for even bass across both rows.",
    room: { widthFt: 15, lengthFt: 22, heightFt: 9, seatDistanceFt: 12, rows: 2, seatsPerRow: 3 },
    items: [
      { slot: "display", slug: "jvc-dla-nz500", qty: 1 },
      { slot: "screen", slug: "elite-etb120hw3-e8", qty: 1 },
      { slot: "receiver", slug: "denon-avr-x6800h", qty: 1 },
      { slot: "front", slug: "svs-prime-pinnacle", qty: 2 },
      { slot: "center", slug: "svs-prime-center", qty: 1 },
      { slot: "surround", slug: "svs-prime-bookshelf", qty: 2 },
      { slot: "rear", slug: "svs-prime-bookshelf", qty: 2 },
      { slot: "height", slug: "svs-prime-elevation", qty: 4 },
      { slot: "subwoofer", slug: "svs-pb-2000-pro", qty: 2 },
      { slot: "source", slug: "panasonic-dp-ub820", qty: 1 },
      { slot: "source", slug: "apple-tv-4k-4th-gen-128gb", qty: 1 },
    ],
  },
  {
    title: "Big-room 9.4.6 flagship",
    layout: "9.4.6",
    description:
      "Everything the format can do. The Marantz AV 10 processes all fifteen channels and the AMP 10 powers them. Four R3 Metas line the side walls as front wides and side surrounds (the Surrounds row), and six in-ceiling KEFs cover the top front, middle and rear pairs. Four sealed 17 inch subs, one per wall midpoint, flatten the bass across three rows.",
    room: { widthFt: 20, lengthFt: 28, heightFt: 10, seatDistanceFt: 14, rows: 3, seatsPerRow: 4 },
    items: [
      { slot: "display", slug: "sony-vpl-xw7000es", qty: 1 },
      { slot: "screen", slug: "stewart-wsdq135hst13g4ezx", qty: 1 },
      { slot: "receiver", slug: "marantz-av-10", qty: 1 },
      { slot: "amplifier", slug: "marantz-amp-10", qty: 1 },
      { slot: "front", slug: "kef-r11-meta", qty: 2 },
      { slot: "center", slug: "kef-r2-meta", qty: 1 },
      { slot: "surround", slug: "kef-r3-meta", qty: 4 },
      { slot: "rear", slug: "kef-r3-meta", qty: 2 },
      { slot: "height", slug: "kef-ci200rr-thx", qty: 6 },
      { slot: "subwoofer", slug: "svs-sb17-ultra-revolution", qty: 4 },
      { slot: "source", slug: "magnetar-udp900-mkii", qty: 1 },
      { slot: "source", slug: "apple-tv-4k-4th-gen-128gb", qty: 1 },
    ],
  },
];

// ---------------------------------------------------------------------------

const ROOT = new URL("..", import.meta.url).pathname;

async function main() {
  const args = new Set(process.argv.slice(2));
  const dryRun = args.has("--dry-run");
  const prod = args.has("--prod");

  const catalog = await loadCatalog();
  const bySlug = new Map(catalog.products.map((p) => [p.slug, p]));
  let failed = false;

  for (const build of STAFF_BUILDS) {
    const lines: BuildContext["lines"] = [];
    for (const item of build.items) {
      const p = bySlug.get(item.slug);
      if (p === undefined) {
        console.error(`✗ ${build.title}: unknown slug ${item.slug}`);
        failed = true;
        continue;
      }
      const max = SLOTS[item.slot].maxQty;
      if (item.qty < 1 || item.qty > max) {
        console.error(`✗ ${build.title}: ${item.slot} qty ${item.qty} outside 1..${max}`);
        failed = true;
      }
      const product: Product = {
        _id: p.slug,
        category: p.category,
        brand: p.brand,
        name: p.name,
        model: p.model,
        family: p.family,
        msrp: p.msrp,
        bestPrice: computeBestPrice(p),
        specs: p.specs as Record<string, unknown>,
      };
      lines.push({ slot: item.slot, qty: item.qty, product });
    }
    const ctx: BuildContext = { layout: build.layout, lines, room: build.room };
    const issues = evaluateBuild(ctx).filter((i) => i.severity !== "ok");
    const summary = summarizeBuild(ctx);
    const errors = issues.filter((i) => i.severity === "error");
    const total = summary.total === null ? "no price" : `$${Math.round(summary.total).toLocaleString("en-US")}`;
    console.log(`${errors.length ? "✗" : "✓"} ${build.title} (${build.layout}, ${total})`);
    for (const i of issues) console.log(`    ${i.severity.padEnd(7)} ${i.title}: ${i.detail}`);
    if (errors.length) failed = true;
  }

  if (failed) {
    console.error("\nFix the builds above before seeding.");
    process.exit(1);
  }
  if (dryRun) {
    console.log("\nDry run: nothing written.");
    return;
  }

  const payload = {
    builds: STAFF_BUILDS.map((b) => ({
      title: b.title,
      layout: b.layout,
      description: b.description,
      ...(b.room ? { room: b.room } : {}),
      items: b.items,
    })),
  };
  const cmd = ["bunx", "convex", "run", "community:seedStaffBuilds", JSON.stringify(payload)];
  if (prod) cmd.push("--prod");
  const proc = Bun.spawn(cmd, { cwd: ROOT, stdout: "pipe", stderr: "pipe" });
  const [out, err, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  if (code !== 0) {
    console.error(`convex run failed (${code}):\n${err || out}`);
    process.exit(1);
  }
  console.log(`\nSeeded on ${prod ? "PRODUCTION" : "dev"}: ${out.trim()}`);
}

if (import.meta.main) await main();
