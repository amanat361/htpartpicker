/**
 * Pages that exist yet. Phase 4 ships guides, the guided builder and the room planner; until then
 * links to them stay hidden instead of leading to 404s. Flip a flag when its route lands.
 */
import type { GuideSlug } from "./compat/types";

export const LIVE_ROUTES: Readonly<Record<"guides" | "guided" | "planner", boolean>> = {
  guides: false,
  guided: false,
  planner: false,
};

/** Link to a guide, or null while guides aren't live. */
export function guideHref(slug: GuideSlug | undefined): string | null {
  return LIVE_ROUTES.guides && slug ? `/guides/${slug}` : null;
}
