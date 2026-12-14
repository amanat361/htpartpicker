/**
 * Community builds. Integration points:
 *
 * - <PublishBuildButton buildId /> (publish-dialog.tsx): put it in the build page header. Renders
 *   nothing for builds the viewer doesn't own; "Publish" / "Published" otherwise; opens the
 *   publish dialog (sign-in prompt for anonymous visitors).
 * - <Gallery /> (gallery.tsx): the /builds grid; must sit inside <Suspense> (reads search params).
 * - <BuildCard build /> (build-card.tsx): one gallery card, e.g. for featured builds on the
 *   landing page with `useQuery(api.community.listPublic, ...)` rows.
 * - <CommunityBuild shareId /> (community-build.tsx): /b/<shareId> with the community layer.
 */
export { BuildCard, BuildCardSkeleton, type BuildCardData } from './build-card'
export { CommunityBuild } from './community-build'
export { Gallery } from './gallery'
export { PublishBuildButton, PublishDialog, signInHref } from './publish-dialog'
export { StaffBadge } from './staff-badge'
