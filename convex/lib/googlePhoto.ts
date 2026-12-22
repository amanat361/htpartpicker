/**
 * The address to copy a Google profile picture from, at 384px, or null when it isn't one. Only
 * Google's own image hosts are fetched. Google puts the size at the end: "...=s96-c".
 */
export function googlePhotoUrl(picture: string | undefined): string | null {
  if (!picture) return null;
  let url: URL;
  try {
    url = new URL(picture);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.port !== "" || !url.hostname.endsWith(".googleusercontent.com")) return null;
  return url.href.replace(/=s\d+(-c)?$/, "=s384-c");
}
