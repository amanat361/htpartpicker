/**
 * Pages that exist. Every flag is on since phase 4 shipped guides, the guided builder and the room
 * planner; the flags stay so a route can be hidden again without hunting down its links.
 */
import type { GuideSlug } from "./compat/types";

export const LIVE_ROUTES: Readonly<Record<"guides" | "guided" | "planner", boolean>> = {
  guides: true,
  guided: true,
  planner: true,
};

/** Link to a guide, or null while guides aren't live. */
export function guideHref(slug: GuideSlug | undefined): string | null {
  return LIVE_ROUTES.guides && slug ? `/guides/${slug}` : null;
}
