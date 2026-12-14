/**
 * The guides: metadata, reading order and topic groups. Bodies are the MDX files next to this
 * file; their table of contents and reading time come from stats.generated.ts.
 *
 * Every compat GuideSlug has a guide here (guides.test.ts checks), plus "start-here".
 */
import type { MDXContent } from "mdx/types";
import type { Category } from "@/lib/catalog/types";
import { GUIDE_SLUGS, type GuideSlug } from "@/lib/compat/types";
import { GUIDE_STATS } from "./stats.generated";

export type AnyGuideSlug = GuideSlug | "start-here";

export type GuideTopic = "planning" | "sound" | "video" | "connections";

export const GUIDE_TOPICS: readonly { id: GuideTopic; title: string; description: string }[] = [
  { id: "planning", title: "Planning", description: "Where to start, what to buy first and how the room shapes it." },
  { id: "sound", title: "Speakers & sound", description: "Placement, power and getting speakers to work together." },
  { id: "video", title: "Video", description: "Screen size, projectors and HDR." },
  { id: "connections", title: "Connections", description: "HDMI, eARC and adding amplifiers." },
];

/** A link from a guide into the part tables, already filtered for what the guide recommends. */
export type RelatedPart = { category: Category; label: string; href: string };

export type GuideMeta = {
  slug: AnyGuideSlug;
  title: string;
  /** One or two sentences for the index, search results and social cards. */
  description: string;
  topic: GuideTopic;
  related: RelatedPart[];
  /** ISO date the guide was last reviewed; pages format it for people. */
  updated: string;
};

export type Guide = GuideMeta & {
  words: number;
  minutes: number;
  sections: { id: string; title: string }[];
};

const UPDATED = "2026-12-14";

/** Reading order: the index groups by topic, prev/next follows this list. */
const META: readonly GuideMeta[] = [
  {
    slug: "start-here",
    title: "Plan your first home theater",
    description:
      "The order to decide things in, from the seat to the receiver to the last cable, and a sensible way to split the budget.",
    topic: "planning",
    updated: UPDATED,
    related: [
      { category: "tv", label: "TVs 77 inches and up", href: "/products/tvs?size=77-" },
      { category: "receiver", label: "Receivers with 9 or more channels", href: "/products/receivers?channels=9-" },
      { category: "subwoofer", label: "Subwoofers", href: "/products/subwoofers" },
    ],
  },
  {
    slug: "receiver-channels",
    title: "How many receiver channels you need",
    description:
      "Read a layout like 7.1.4, place each speaker at Dolby's angles, and tell amplified channels from processing channels.",
    topic: "planning",
    updated: UPDATED,
    related: [
      { category: "receiver", label: "Receivers with 9 or more amplified channels", href: "/products/receivers?channels=9-" },
      { category: "receiver", label: "Receivers with 11-channel processing", href: "/products/receivers?processing=11-" },
      { category: "receiver", label: "AV processors", href: "/products/receivers?kind=Processor" },
    ],
  },
  {
    slug: "soundbar-vs-receiver",
    title: "Soundbar or receiver",
    description: "What each gives up, when a soundbar is the right call, and what to look for if you buy one.",
    topic: "planning",
    updated: UPDATED,
    related: [
      { category: "soundbar", label: "Soundbars with Atmos and rears", href: "/products/soundbars?atmos=1&rears=1" },
      { category: "soundbar", label: "Expandable soundbars", href: "/products/soundbars?expandable=1" },
      { category: "receiver", label: "Receivers with 7 or more channels", href: "/products/receivers?channels=7-" },
    ],
  },
  {
    slug: "room-acoustics-basics",
    title: "Room acoustics basics",
    description:
      "Seat position, first reflections, absorption thickness and what room correction can and can't fix.",
    topic: "planning",
    updated: UPDATED,
    related: [
      { category: "receiver", label: "Receivers and their room correction", href: "/products/receivers" },
      { category: "subwoofer", label: "Subwoofers", href: "/products/subwoofers" },
    ],
  },
  {
    slug: "atmos-heights",
    title: "Dolby Atmos height speakers",
    description:
      "Dolby's elevation angles for top front, middle and rear speakers, two heights or four, and in-ceiling vs upfiring.",
    topic: "sound",
    updated: UPDATED,
    related: [
      { category: "speaker", label: "In-ceiling speakers", href: "/products/speakers?role=in-ceiling" },
      { category: "speaker", label: "Atmos upfiring modules", href: "/products/speakers?role=atmos-module" },
      { category: "receiver", label: "Receivers with 11-channel processing", href: "/products/receivers?processing=11-" },
    ],
  },
  {
    slug: "matching-speakers",
    title: "Matching speakers across the front",
    description: "Why the front left, center and right should share a series, and how to pick a center that keeps dialogue clear.",
    topic: "sound",
    updated: UPDATED,
    related: [
      { category: "speaker", label: "Center channels", href: "/products/speakers?role=center" },
      { category: "speaker", label: "Bookshelf speakers", href: "/products/speakers?role=bookshelf" },
      { category: "speaker", label: "Tower speakers", href: "/products/speakers?role=tower" },
    ],
  },
  {
    slug: "speaker-impedance",
    title: "Speaker impedance and your receiver",
    description:
      "What 4, 6 and 8 ohms mean for your receiver, what the impedance switch does, and why sensitivity matters as much.",
    topic: "sound",
    updated: UPDATED,
    related: [
      { category: "receiver", label: "Receivers rated down to 4 ohms", href: "/products/receivers?minImp=-4" },
      { category: "speaker", label: "Speakers with 90 dB or more sensitivity", href: "/products/speakers?sens=90-" },
      { category: "amplifier", label: "Power amplifiers", href: "/products/amplifiers" },
    ],
  },
  {
    slug: "subwoofer-placement",
    title: "Subwoofer placement",
    description: "Where to start a sub, how to do the subwoofer crawl, and why two subs smooth bass better than one bigger one.",
    topic: "sound",
    updated: UPDATED,
    related: [
      { category: "subwoofer", label: "Sealed subwoofers", href: "/products/subwoofers?enclosure=Sealed" },
      { category: "subwoofer", label: "Subwoofers with 12 inch drivers and up", href: "/products/subwoofers?driver=12-" },
      { category: "receiver", label: "Receivers with 11-channel processing", href: "/products/receivers?processing=11-" },
    ],
  },
  {
    slug: "screen-size-and-distance",
    title: "Screen size and seating distance",
    description: "Size the screen by viewing angle: SMPTE's 30 degrees, THX's 40, and a table of sizes for every seat distance.",
    topic: "video",
    updated: UPDATED,
    related: [
      { category: "tv", label: "TVs 77 inches and up", href: "/products/tvs?size=77-" },
      { category: "screen", label: "Screens from 100 to 135 inches", href: "/products/screens?diag=100-135" },
      { category: "projector", label: "Projectors", href: "/products/projectors" },
    ],
  },
  {
    slug: "projector-throw",
    title: "Projector throw distance",
    description: "Throw ratio math, zoom and lens shift, ultra short throw screens, and how bright a projector needs to be.",
    topic: "video",
    updated: UPDATED,
    related: [
      { category: "projector", label: "Projectors with lens shift", href: "/products/projectors?lensShift=1" },
      { category: "projector", label: "Ultra short throw projectors", href: "/products/projectors?ust=1" },
      { category: "screen", label: "UST-compatible screens", href: "/products/screens?ust=1" },
    ],
  },
  {
    slug: "dolby-vision",
    title: "Dolby Vision and HDR10",
    description: "What dynamic metadata does, which brands support which format, and what matters more than the logo.",
    topic: "video",
    updated: UPDATED,
    related: [
      { category: "tv", label: "TVs with Dolby Vision", href: "/products/tvs?hdr=Dolby%20Vision" },
      { category: "tv", label: "TVs by peak brightness", href: "/products/tvs?sort=-brightness" },
      { category: "source", label: "Sources with Dolby Vision", href: "/products/sources?hdr=Dolby%20Vision" },
    ],
  },
  {
    slug: "hdmi-21-and-earc",
    title: "HDMI 2.1 and eARC",
    description: "When you need HDMI 2.1, what eARC adds over ARC, and the two good ways to wire a system.",
    topic: "connections",
    updated: UPDATED,
    related: [
      { category: "receiver", label: "Receivers with 2 or more HDMI 2.1 inputs", href: "/products/receivers?hdmi21=2-" },
      { category: "tv", label: "TVs with eARC", href: "/products/tvs?earc=1" },
      { category: "source", label: "Sources that output 4K 120", href: "/products/sources?needs21=1" },
    ],
  },
  {
    slug: "external-amplifiers",
    title: "Adding an external amplifier",
    description: "When an amp is worth it, what the receiver needs, how much power really helps, and how to wire it.",
    topic: "connections",
    updated: UPDATED,
    related: [
      { category: "amplifier", label: "Power amplifiers", href: "/products/amplifiers" },
      { category: "receiver", label: "Receivers with full pre-outs", href: "/products/receivers?preouts=1" },
      { category: "receiver", label: "AV processors", href: "/products/receivers?kind=Processor" },
    ],
  },
];

export const ALL_GUIDE_SLUGS: readonly AnyGuideSlug[] = ["start-here", ...GUIDE_SLUGS];

export const GUIDES: readonly Guide[] = META.map((m) => {
  const stats = GUIDE_STATS[m.slug];
  return { ...m, words: stats?.words ?? 0, minutes: stats?.minutes ?? 1, sections: stats?.sections ?? [] };
});

const BY_SLUG = new Map<string, Guide>(GUIDES.map((g) => [g.slug, g]));

export function getGuide(slug: string): Guide | undefined {
  return BY_SLUG.get(slug);
}

export function isGuideSlug(slug: string): slug is AnyGuideSlug {
  return BY_SLUG.has(slug);
}

/** Previous and next guide in reading order. */
export function guideNeighbors(slug: AnyGuideSlug): { prev?: Guide; next?: Guide } {
  const i = GUIDES.findIndex((g) => g.slug === slug);
  return { prev: i > 0 ? GUIDES[i - 1] : undefined, next: i >= 0 && i < GUIDES.length - 1 ? GUIDES[i + 1] : undefined };
}

export function guidesByTopic(): { topic: (typeof GUIDE_TOPICS)[number]; guides: Guide[] }[] {
  return GUIDE_TOPICS.map((topic) => ({ topic, guides: GUIDES.filter((g) => g.topic === topic.id) }));
}

/**
 * MDX bodies, loaded statically so every guide is part of the build. Keyed by slug; the
 * test checks each slug has a file and each file has a slug.
 */
export const GUIDE_BODIES: Record<AnyGuideSlug, () => Promise<{ default: MDXContent }>> = {
  "start-here": () => import("./start-here.mdx"),
  "receiver-channels": () => import("./receiver-channels.mdx"),
  "soundbar-vs-receiver": () => import("./soundbar-vs-receiver.mdx"),
  "room-acoustics-basics": () => import("./room-acoustics-basics.mdx"),
  "atmos-heights": () => import("./atmos-heights.mdx"),
  "matching-speakers": () => import("./matching-speakers.mdx"),
  "speaker-impedance": () => import("./speaker-impedance.mdx"),
  "subwoofer-placement": () => import("./subwoofer-placement.mdx"),
  "screen-size-and-distance": () => import("./screen-size-and-distance.mdx"),
  "projector-throw": () => import("./projector-throw.mdx"),
  "dolby-vision": () => import("./dolby-vision.mdx"),
  "hdmi-21-and-earc": () => import("./hdmi-21-and-earc.mdx"),
  "external-amplifiers": () => import("./external-amplifiers.mdx"),
};
