import { describe, expect, test } from "bun:test";
import {
  DOLBY,
  EAR_HEIGHT_FT,
  FRONT_INSET_FT,
  WALL_INSET_FT,
  azimuthOf,
  castToWall,
  channelsFor,
  placeScreen,
  placeSeats,
  placeSpeakers,
  placeSubs,
  roomFrame,
  type RoomFrame,
} from "./placement";
import { computePlan } from "./plan";
import { DEFAULT_STATE, fromSavedRoom, parseStored, sameRoom, toSavedRoom, validate } from "./state";

const room: RoomFrame = { frontWidthFt: 14, depthFt: 20, heightFt: 9 };
const main = { x: 7, y: 12 };

describe("roomFrame", () => {
  test("short wall: the display wall is the shorter side", () => {
    expect(roomFrame({ widthFt: 20, lengthFt: 14, heightFt: 9, displayWall: "short" })).toEqual(room);
  });
  test("long wall swaps width and depth", () => {
    expect(roomFrame({ widthFt: 14, lengthFt: 20, heightFt: 9, displayWall: "long" })).toEqual({ frontWidthFt: 20, depthFt: 14, heightFt: 9 });
  });
});

describe("castToWall", () => {
  const box = { minX: 0, maxX: 14, minY: 1, maxY: 20 };
  test("straight ahead hits the front plane", () => {
    expect(castToWall(main, 0, box)).toEqual({ x: 7, y: 1 });
  });
  test("90 degrees right hits the right wall level with the seat", () => {
    const p = castToWall(main, 90, box)!;
    expect(p.x).toBeCloseTo(14);
    expect(p.y).toBeCloseTo(12);
  });
  test("straight back hits the back wall", () => {
    const p = castToWall(main, 180, box)!;
    expect(p.x).toBeCloseTo(7);
    expect(p.y).toBeCloseTo(20);
  });
  test("outside the box is null", () => {
    expect(castToWall({ x: -1, y: 5 }, 0, box)).toBeNull();
  });
  test("hit lands on the azimuth it was cast at", () => {
    for (const az of [-150, -100, -30, 22, 60, 115, 142]) {
      const p = castToWall(main, az, box)!;
      expect(azimuthOf(main, p)).toBeCloseTo(az, 6);
    }
  });
});

describe("channelsFor", () => {
  test("2.0 is a pair", () => {
    expect(channelsFor("2.0")).toEqual(["L", "R"]);
  });
  test("5.1.2 has surrounds and top middles", () => {
    expect(channelsFor("5.1.2")).toEqual(["L", "C", "R", "Ls", "Rs", "Ltm", "Rtm"]);
  });
  test("7.1.4 adds rears and top front / top rear", () => {
    expect(channelsFor("7.1.4")).toEqual(["L", "C", "R", "Ls", "Rs", "Lrs", "Rrs", "Ltf", "Rtf", "Ltr", "Rtr"]);
  });
  test("9.4.6 has wides and three pairs overhead", () => {
    const c = channelsFor("9.4.6");
    expect(c).toHaveLength(15);
    expect(c).toContain("Lw");
    expect(c).toContain("Ltm");
  });
  test("an invalid layout has no channels", () => {
    expect(channelsFor("soundbar")).toEqual([]);
  });
});

describe("placeSpeakers", () => {
  test("every ear-level speaker sits at its Dolby angle in a roomy room", () => {
    const plan = placeSpeakers("9.4.6", { frontWidthFt: 18, depthFt: 26, heightFt: 9 }, { x: 9, y: 13 }, 7);
    for (const s of plan.speakers) expect(s.ok).toBe(true);
    const by = (id: string) => plan.speakers.find((s) => s.id === id)!;
    expect(by("C").angleDeg).toBeCloseTo(0);
    expect(by("Lw").angleDeg).toBeCloseTo(DOLBY.wide.target, 4);
    expect(by("Ls").angleDeg).toBeCloseTo(DOLBY.surround7.target, 4);
    expect(by("Rrs").angleDeg).toBeCloseTo(DOLBY.rear.target, 4);
  });

  test("left and right mirror across the room's center line", () => {
    const plan = placeSpeakers("7.1.4", room, main, 6);
    const pairs = [["L", "R"], ["Ls", "Rs"], ["Lrs", "Rrs"], ["Ltf", "Rtf"], ["Ltr", "Rtr"]] as const;
    for (const [l, r] of pairs) {
      const a = plan.speakers.find((s) => s.id === l)!;
      const b = plan.speakers.find((s) => s.id === r)!;
      expect(a.x + b.x).toBeCloseTo(room.frontWidthFt);
      expect(a.y).toBeCloseTo(b.y);
    }
  });

  test("fronts flank the screen, inside 22 to 30 degrees", () => {
    // A 65 in TV from 12 ft is narrow: fronts sit at Dolby's 22 degree minimum.
    const narrow = placeSpeakers("5.1", room, main, 4.72);
    expect(narrow.frontTargetDeg).toBeCloseTo(22);
    // A 120 in screen from 12 ft: aimed just outside its edge.
    const wide = placeSpeakers("5.1", room, main, 8.72);
    const edge = (Math.atan2(8.72 / 2, main.y - FRONT_INSET_FT) * 180) / Math.PI;
    expect(wide.frontTargetDeg).toBeCloseTo(edge + 2.5);
    expect(wide.frontTargetDeg).toBeLessThanOrEqual(30);
    const L = wide.speakers.find((s) => s.id === "L")!;
    expect(L.y).toBeCloseTo(FRONT_INSET_FT);
    expect(L.x).toBeLessThan(7 - 8.72 / 2);
  });

  test("a screen wider than 60 degrees puts the fronts behind it", () => {
    const plan = placeSpeakers("5.1", room, main, 14);
    expect(plan.frontsBehindScreen).toBe(true);
    expect(plan.frontTargetDeg).toBe(30);
  });

  test("5-channel surrounds go to 115, 7-channel side surrounds to 100", () => {
    const five = placeSpeakers("5.1", room, main, 6).speakers.find((s) => s.id === "Rs")!;
    const seven = placeSpeakers("7.1", room, main, 6).speakers.find((s) => s.id === "Rs")!;
    expect(five.angleDeg).toBeCloseTo(115, 4);
    expect(five.x).toBeCloseTo(room.frontWidthFt - WALL_INSET_FT);
    expect(seven.angleDeg).toBeCloseTo(100, 4);
  });

  test("rears land on the back wall when there is room behind the seat", () => {
    const rear = placeSpeakers("7.1", room, main, 6).speakers.find((s) => s.id === "Lrs")!;
    expect(rear.y).toBeCloseTo(room.depthFt - WALL_INSET_FT);
    expect(rear.inRange).toBe(true);
  });

  test("a seat against the back wall can't get rears behind it", () => {
    const plan = placeSpeakers("7.1", room, { x: 7, y: 19.5 }, 6);
    const rear = plan.speakers.find((s) => s.id === "Lrs")!;
    // On the back wall right behind the head.
    expect(rear.tooClose).toBe(true);
    expect(rear.ok).toBe(false);
  });

  test("top front and top rear sit 45 degrees up from the ears", () => {
    const plan = placeSpeakers("7.1.4", room, main, 6);
    const rise = room.heightFt - EAR_HEIGHT_FT;
    const tf = plan.speakers.find((s) => s.id === "Ltf")!;
    const tr = plan.speakers.find((s) => s.id === "Ltr")!;
    expect(tf.z).toBe(room.heightFt);
    expect(tf.y).toBeCloseTo(main.y - rise);
    expect(tf.angleDeg).toBeCloseTo(45);
    expect(tr.y).toBeCloseTo(main.y + rise);
    expect(tr.angleDeg).toBeCloseTo(135);
    // In line with the front left across the room.
    const L = plan.speakers.find((s) => s.id === "L")!;
    expect(tf.x).toBeCloseTo(L.x);
  });

  test("top middle sits just in front of the seat at 80 degrees", () => {
    const tm = placeSpeakers("5.1.2", room, main, 6).speakers.find((s) => s.id === "Rtm")!;
    expect(tm.angleDeg).toBeCloseTo(80);
    expect(tm.y).toBeLessThan(main.y);
    expect(tm.inRange).toBe(true);
  });

  test("a seat near the back wall pushes top rears out of range", () => {
    const tr = placeSpeakers("7.1.4", room, { x: 7, y: 19 }, 6).speakers.find((s) => s.id === "Ltr")!;
    expect(tr.y).toBeCloseTo(room.depthFt - WALL_INSET_FT);
    expect(tr.inRange).toBe(false);
  });

  test("distance is ear to speaker in 3D", () => {
    const C = placeSpeakers("3.1", room, main, 6).speakers.find((s) => s.id === "C")!;
    expect(C.distanceFt).toBeCloseTo(main.y - FRONT_INSET_FT);
  });
});

describe("placeSubs", () => {
  test("one sub goes at the middle of the front wall", () => {
    const { subs } = placeSubs(1, room);
    expect(subs).toHaveLength(1);
    expect(subs[0]!.x).toBeCloseTo(7);
    expect(subs[0]!.y).toBeLessThan(1);
  });
  test("two subs at the front wall quarter points", () => {
    const { subs } = placeSubs(2, room);
    expect(subs.map((s) => s.x)).toEqual([3.5, 10.5]);
  });
  test("four subs at the middle of each wall", () => {
    const { subs } = placeSubs(4, room);
    expect(subs).toHaveLength(4);
    expect(subs.filter((s) => s.x === 7)).toHaveLength(2);
    expect(subs.filter((s) => s.y === 10)).toHaveLength(2);
  });
  test("no subs, no advice", () => {
    expect(placeSubs(0, room)).toEqual({ subs: [], advice: "" });
  });
});

describe("placeSeats", () => {
  test("the middle seat of the first row is the main seat", () => {
    const plan = placeSeats(room, 12, 2, 3);
    expect(plan.seats).toHaveLength(6);
    const mains = plan.seats.filter((s) => s.main);
    expect(mains).toHaveLength(1);
    expect(mains[0]!.x).toBeCloseTo(7);
    expect(plan.seats.filter((s) => s.row === 2).every((s) => s.y === 18 && s.floorFt === 1)).toBe(true);
  });
  test("rows past the back wall are flagged", () => {
    expect(placeSeats(room, 12, 3, 3).rowsPastBackWall).toEqual([3]);
  });
  test("a row wider than the room is flagged", () => {
    expect(placeSeats(room, 12, 1, 6).rowTooWide).toBe(true);
  });
});

describe("placeScreen", () => {
  test("eye level a third of the way up the image", () => {
    const s = placeScreen(120, "16:9", room, 12);
    expect(s.bottomFt + s.heightFt / 3).toBeCloseTo(EAR_HEIGHT_FT);
    expect(s.tooTall).toBe(false);
  });
  test("small TVs keep an 18 in bottom edge", () => {
    expect(placeScreen(40, "16:9", room, 8).bottomFt).toBeGreaterThanOrEqual(1.5 - 1e-9);
  });
  test("a low ceiling lowers the image, then flags it", () => {
    const low: RoomFrame = { ...room, heightFt: 7 };
    const s = placeScreen(150, "16:9", low, 12);
    expect(s.topFt).toBeCloseTo(7 - 4 / 12);
    expect(placeScreen(200, "16:9", low, 12).tooTall).toBe(true);
  });
});

describe("computePlan", () => {
  test("projector fit uses the room depth on the display axis", () => {
    const p = computePlan(
      { ...DEFAULT_STATE, displayType: "projector", sizeIn: 120 },
      { projector: { name: "Test", throwRatioMin: 1.35, throwRatioMax: 2.84 } },
    );
    expect(p.projector?.fits).toBe(true);
    expect(p.projector?.minFt).toBeCloseTo((1.35 * 104.59) / 12, 1);
    expect(p.projector!.suggestedFt).toBeLessThanOrEqual(p.frame.depthFt - 2);
  });
  test("no projector line for a TV plan", () => {
    expect(computePlan(DEFAULT_STATE, { projector: { name: "x", throwRatioMin: 1, throwRatioMax: 2 } }).projector).toBeNull();
  });
  test("back row angle checked against THX 36", () => {
    const p = computePlan({ ...DEFAULT_STATE, rows: 2, lengthFt: 24, sizeIn: 85 });
    expect(p.backRowDeg).not.toBeNull();
    expect(p.backRowBelowThx).toBe(true);
  });
});

describe("saved room", () => {
  test("round trips through the build's room, oriented to the display wall", () => {
    const s = { ...DEFAULT_STATE, widthFt: 14, lengthFt: 20, displayWall: "long" as const };
    const saved = toSavedRoom(s);
    expect(saved.widthFt).toBe(20);
    expect(saved.lengthFt).toBe(14);
    const back = fromSavedRoom(saved);
    expect(back).toMatchObject({ widthFt: 14, lengthFt: 20, displayWall: "long" });
    expect(sameRoom(saved, toSavedRoom(back))).toBe(true);
  });
  test("a room saved without a wall reads width as the display wall", () => {
    expect(fromSavedRoom({ widthFt: 20, lengthFt: 14, heightFt: 9, seatDistanceFt: 10, rows: 1, seatsPerRow: 3 }).displayWall).toBe("long");
  });
  test("validate catches a seat behind the back wall", () => {
    expect(validate({ ...DEFAULT_STATE, seatDistanceFt: 25 }).seatDistanceFt).toBeDefined();
    expect(validate(DEFAULT_STATE)).toEqual({});
  });
  test("stored inputs drop junk", () => {
    expect(parseStored("{bad")).toBeNull();
    expect(parseStored(JSON.stringify({ widthFt: -1, layout: "soundbar", units: "metric", rows: 2 }))).toEqual({ units: "metric", rows: 2 });
  });
});
