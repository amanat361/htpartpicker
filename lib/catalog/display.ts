/**
 * How a projector's resolution reads to a buyer. XPR DLP and Epson's shifters put a 4K image on
 * screen without a native 4K chip, and enthusiasts care about the difference, so those say
 * "4K (pixel shift)" rather than passing for native 4K.
 */
export function projectorResolution(specs: Record<string, unknown> | null | undefined): string | null {
  if (!specs) return null;
  if (specs.pixelShift4K === true) return "4K (pixel shift)";
  const res = specs.nativeResolution;
  return typeof res === "string" && res !== "" ? res : null;
}

/** True only for a native 4K imager (LCoS and the like), not pixel shift. */
export function isNative4K(specs: Record<string, unknown> | null | undefined): boolean {
  return !!specs && specs.nativeResolution === "4K" && specs.pixelShift4K !== true;
}
