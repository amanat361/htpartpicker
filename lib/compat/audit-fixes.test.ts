import { describe, expect, test } from "bun:test";
import { isNative4K, projectorResolution } from "../catalog/display";
import { checkCandidate, type BuildContext } from "./index";
import * as f from "./fixtures";

describe("soundbar setups", () => {
  const ctx: BuildContext = { layout: "soundbar", lines: [] };

  test("a receiver is not compatible with a soundbar setup", () => {
    const r = checkCandidate(ctx, f.denonX3800, "receiver");
    expect(r.status).toBe("incompatible");
    expect(r.issues[0]!.id).toBe("soundbar-vs-receiver");
  });

  test("passive speakers are not compatible either", () => {
    expect(checkCandidate(ctx, f.klipschR600f, "front").status).toBe("incompatible");
  });

  test("a subwoofer still is", () => {
    expect(checkCandidate(ctx, f.sonosSub, "subwoofer").status).not.toBe("incompatible");
  });
});

describe("projector resolution", () => {
  test("pixel shift never reads as native 4K", () => {
    const xpr = { nativeResolution: "4K", pixelShift4K: true };
    expect(projectorResolution(xpr)).toBe("4K (pixel shift)");
    expect(isNative4K(xpr)).toBe(false);
    expect(projectorResolution({ nativeResolution: "4K", pixelShift4K: false })).toBe("4K");
    expect(isNative4K({ nativeResolution: "4K", pixelShift4K: false })).toBe(true);
    expect(projectorResolution({ nativeResolution: "1080p", pixelShift4K: true })).toBe("4K (pixel shift)");
  });
});
