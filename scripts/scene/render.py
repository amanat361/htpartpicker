"""
Render the homepage builds: every plan in data/landing.json as a cutaway room, day and night.

  uv run --no-project --python 3.13 --with bpy python scripts/scene/render.py [--only tv-6000,...] [--look day|night]
      [--width 1920] [--samples 160] [--out dir]

Run scripts/scene/models.ts first. Writes <out>/<display>-<budget>-<look>.png (transparent) and <out>/<display>-<budget>.json, where each
part sits in the picture. scripts/scene/export.ts turns them into public/landing/scene/*.webp.
"""
import argparse, glob, json, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from bpy_extras.object_utils import world_to_camera_view
import kit
from kit import *
from parts import *

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
ap = argparse.ArgumentParser()
ap.add_argument("--only", default="")
ap.add_argument("--look", default="day,night")
ap.add_argument("--width", type=int, default=1920)
ap.add_argument("--samples", type=int, default=160)
ap.add_argument("--threads", type=int, default=5)
ap.add_argument("--out", default=os.path.join(ROOT, "data/scene-renders"))
A = ap.parse_args()
os.makedirs(A.out, exist_ok=True)

W, D, H = 224, 360, 150  # room, inches; it runs past the frame on every side but the left
R_ = 420  # the front wall and floor carry on to the right
ASPECT = 2.05

catalog = {}
for f in glob.glob(os.path.join(ROOT, "data/catalog/*.json")):
    j = json.load(open(f))
    for p in j if isinstance(j, list) else j["products"]:
        catalog[p["slug"]] = p
plans = json.load(open(os.path.join(ROOT, "data/landing.json")))["plans"]


def room(night):
    g = group("room")
    wall = mat("wall", "#bdb9dd", 0.92)
    edge = mat("edge", "#f3f2fa", 0.8)
    oak = mat("oak", "#b98d63", 0.42, grain="plank", scale=0.55, bump=0.08)
    slat = mat("slat", "#7d5a43", 0.55, grain="wood", scale=1.6, bump=0.15)
    felt = mat("felt", "#1d1b22", 0.95)
    n = 74
    for i in range(n):  # floorboards
        bw = R_ / n
        box(g, oak, bw - 0.12, D, 1.2, -W / 2 + bw * (i + 0.5), -D / 2, -1.2, r=0.06, seg=1).location.y = 0
    box(g, wall, R_ + 6, 6, H, R_ / 2 - W / 2 - 3, 3, 0, r=0.05)
    box(g, wall, 6, D, H, -W / 2 - 3, -D / 2, 0, r=0.05)
    box(g, edge, R_, 0.8, 4, R_ / 2 - W / 2, -0.4, 0, r=0.2)
    box(g, edge, 0.8, D, 4, -W / 2 + 0.4, -D / 2, 0, r=0.2)
    # Slatted panel behind the screen
    sw = 150
    box(g, felt, sw, 0.5, H - 4, 0, -0.25, 4, r=0)
    k = 62
    for i in range(k):
        box(g, slat, 1.35, 1.1, H - 4, -sw / 2 + (i + 0.5) * sw / k, -0.9, 4, r=0.12, seg=2)
    # Rug
    box(g, mat("rug", "#e4dfe9", 1.0, grain="noise", scale=2.2, bump=0.8, sheen=0.5), 128, 84, 0.6, 0, -112, 0, r=0.3)
    # Picture on the side wall
    f = mat("frame", "#23212b", 0.4)
    for y, c1, c2 in ((-62, "#e8a24a", "#5b3df0"), (-96, "#5b3df0", "#f0b7a0")):
        box(g, f, 1, 25, 33, -W / 2 + 0.5, y, 45, r=0.1)
        box(g, mat("mat" + c1, "#f4f1ec", 0.8), 0.3, 23.4, 31.4, -W / 2 + 1.05, y, 45.8, r=0)
        lathe(g, mat("art" + c1, c1, 0.8), [(0, 0), (7.5, 0)], Matrix.Translation((-W / 2 + 1.26, y - 1, 64)) @ Matrix.Rotation(math.pi / 2, 4, "Z"))
        box(g, mat("art" + c2 + "b", c2, 0.8), 0.1, 19, 6.5, -W / 2 + 1.3, y, 49, r=0)
    # Floor lamp in the back corner
    lamp = group("lamp", (-W / 2 + 17, -17, 0))
    brass = mat("brass", "#b9935a", 0.3, 1.0)
    lathe(lamp, brass, [(0, -0.8), (5.5, -0.8), (5.7, 0)], Matrix.Rotation(-math.pi / 2, 4, "X"))
    lathe(lamp, brass, [(0.35, 0), (0.35, -56)], Matrix.Rotation(-math.pi / 2, 4, "X"), seg=16)
    shade = mat("shade", "#ffd9a8", 0.9, emit=3.2 if night else 1.2)
    lathe(lamp, shade, [(6.2, -52), (7.6, -51.8), (6.0, -65), (0, -65)], Matrix.Rotation(-math.pi / 2, 4, "X"))
    plant(g, W / 2 + 1, -14)
    return g


def plant(g, x, y):
    import random

    rnd = random.Random(4)
    e = group("plant", (x, y, 0))
    up = Matrix.Rotation(-math.pi / 2, 4, "X")
    lathe(e, mat("pot", "#efece8", 0.55), [(0, 0), (5, 0), (6.4, -11), (6.6, -12), (5.9, -12), (5.6, -10.5), (0, -10.5)], up)
    leaf = mat("leaf", "#3f6b4a", 0.45, grain="noise", scale=0.5)
    for i in range(24):
        a, ln, lean = i * 2.4, rnd.uniform(18, 36), rnd.uniform(0.18, 0.75)
        bm = bmesh.new()
        rows, prev = 10, None
        for k in range(rows + 1):
            t = k / rows
            r = ln * t * lean * (0.5 + 0.6 * t)
            z = 10.5 + ln * t * (1 - 0.35 * lean * t)
            hw = 2.3 * math.sin(math.pi * min(1, t * 0.93 + 0.07)) ** 0.8 * (0.35 + 0.65 * t) + 0.05
            c, s = math.cos(a), math.sin(a)
            row = [bm.verts.new((r * c - o * hw * s, r * s + o * hw * c, z + abs(o) * hw * 0.25)) for o in (-1, 0, 1)]
            if prev:
                bm.faces.new((prev[0], prev[1], row[1], row[0]))
                bm.faces.new((prev[1], prev[2], row[2], row[1]))
            prev = row
        obj(bm, "leaf", e, leaf, smooth=True)


def sofa(y):
    """Seats face the screen (+Y)."""
    g = group("sofa", (0, y, 0), 180)
    c = mat("fabric", "#77738c", 0.95, grain="noise", scale=2.5, bump=0.35, sheen=0.4)
    leg = mat("leg", "#4b3427", 0.5)
    w, d = 88, 36
    for sx in (-1, 1):
        for sy in (-1, 1):
            box(g, leg, 1.8, 1.8, 4, sx * (w / 2 - 4), sy * (d / 2 - 4), 0, r=0.2)
    box(g, c, w - 4, d - 2, 8, 0, 0, 4, r=1.6, seg=4)
    box(g, c, w - 6, 8, 24, 0, d / 2 - 4, 6, r=2.6, seg=5)
    for sx in (-1, 1):
        cushion(g, c, 8, d, 19, sx * (w / 2 - 4), 0, 5, 0.5)
        cushion(g, c, 35.6, 27, 7, sx * 18, -3.6, 11.5, 0.8)
        cushion(g, c, 34.6, 8, 17, sx * 18, 8.6, 16.5, 1.2, tilt=-9)
    cushion(g, mat("pillow", "#5b46d8", 0.95, grain="noise", scale=3, bump=0.3, sheen=0.4), 15, 5, 15, 29, 1.5, 18, 1.8, tilt=-16)
    return g


def table(x, y, w, d, h):
    g = group("table", (x, y, 0))
    t = mat("walnut", "#6f4a33", 0.4, grain="woodx", scale=1.4, bump=0.1)
    box(g, t, w, d, 1.3, 0, 0, h - 1.3, r=0.5, seg=4)
    for sx in (-1, 1):
        for sy in (-1, 1):
            box(g, M_()["satin"], 1.2, 1.2, h - 1.3, sx * (w / 2 - 3), sy * (d / 2 - 2.5), 0, r=0.2)
    return g


def console(y=-11):
    g = group("console", (0, y, 0))
    t = mat("walnut", "#6f4a33", 0.4, grain="woodx", scale=1.4, bump=0.1)
    w, d, h, z = 78, 18, 14, 5
    box(g, t, w, d, 1.1, 0, 0, z + h - 1.1, r=0.15)
    box(g, t, w, d, 1.1, 0, 0, z, r=0.15)
    box(g, t, w - 0.6, 0.6, h - 2, 0, d / 2 - 0.6, z + 1, r=0)
    for x in (-w / 2 + 0.7, -13, 13, w / 2 - 0.7):  # set back a touch so no two faces share a plane
        box(g, t, 1.1, d - 0.4, h - 1.8, x, 0, z + 0.9, r=0)
    for sx in (-1, 1):
        for sy in (-1, 1):
            box(g, M_()["satin"], 1.4, 1.4, z, sx * (w / 2 - 4), sy * (d / 2 - 2.5), 0, r=0.15)
    return z + 1.1, z + h  # shelf, top


def place(slot, slug, x, y, z=0.0, rot=0.0):
    w, h, d, build = PARTS[slug]
    g = group("part:" + slot, (x, y, z), rot)
    build(g, w, h, d)
    return h


def furnish(plan, img, night):
    lines = {l["slot"]: l for l in plan["lines"]}
    pic = screen_mat(img, 1.7 if night else 1.25, 16 if night else 1.5)
    proj = plan["display"] == "projector"
    shelf, top = console()
    cy, wall = -11, -1.5
    on_top = 0.0
    if "center" in lines:
        on_top = place("center", lines["center"]["slug"], 0, cy - 3, top)
    if "soundbar" in lines:
        on_top = place("soundbar", lines["soundbar"]["slug"], 0, cy - 4, top)
    hung = lines["screen" if proj else "display"]["slug"]
    s = catalog[hung]["specs"]
    sw, sh = s.get("widthIn") or MODELS[hung]["size"][0], s.get("heightIn") or MODELS[hung]["size"][1]
    bottom = top + on_top + 2.2
    g = group("part:screen" if proj else "part:display", (0, wall, max(bottom, 58 - sh / 2 - (6 if proj else 8))))
    if proj:
        pscreen(g, sw, sh, pic, catalog[lines["screen"]["slug"]]["specs"].get("type") == "Motorized")
    else:
        tv(g, sw, sh, pic)
    half = max(sw + (5 if proj else 0), 78) / 2
    # Gear on the shelves
    for slot, x in (("receiver", 0), ("amplifier", -26), ("source", 26)):
        slug = lines.get(slot, {}).get("slug")
        if slug in PARTS:
            place(slot, slug, x, cy - 0.5, shelf)
    # Speakers
    sofa_y = -128
    tops = {}

    def pair(slot, slug, x, y, rot, floor):
        w, h, d, _ = PARTS[slug]
        for sx in (-1, 1):
            z = 0
            if not floor:
                z = 25 if slot == "front" else 32
                stand(group("part:" + slot, (sx * x, y, 0), sx * rot), w, d, z)
            place(slot, slug, sx * x, y, z, sx * rot)
            tops[(slot, sx)] = (sx * x, y, z + h, sx * rot)

    fx = half + 9.5
    if "front" in lines:
        f = lines["front"]["slug"]
        w, h, d, _ = PARTS[f]
        fx = half + 4 + w / 2 + 2
        pair("front", f, fx, -8 - d / 2, -12, h > 25)
    # rot is applied as sx*rot: positive turns the right-hand speaker to face left, toward the seats
    if "surround" in lines:
        pair("surround", lines["surround"]["slug"], 74, sofa_y - 4, -90, False)
    if "rear" in lines:
        pair("rear", lines["rear"]["slug"], 40, sofa_y - 44, -155, False)
    if "height" in lines and MODELS[lines["height"]["slug"]]["role"] == "atmos-module":  # there is no ceiling to show the others in
        slug = lines["height"]["slug"]
        w, h, d, _ = PARTS[slug]
        built_in = MODELS.get(lines.get("front", {}).get("slug"), {}).get("builtIn")
        # One pair on the fronts unless they fire up themselves, the next pair on the surrounds.
        spots = ([] if built_in else ["front"]) + ["surround"]
        for on in spots[: (lines["height"]["qty"] + 1) // 2]:
            for sx in (-1, 1):
                if (on, sx) in tops:
                    place("height", slug, *tops[(on, sx)])
    fw = PARTS[lines["front"]["slug"]][0] if "front" in lines else 0
    if "subwoofer" in lines:
        slug = lines["subwoofer"]["slug"]
        w, h, d, _ = PARTS[slug]
        x = min(fx + fw / 2 + 4 + w / 2, W / 2 - w / 2 - 4)
        for sx in (1, -1)[: lines["subwoofer"]["qty"]]:
            place("subwoofer", slug, sx * x, -8 - d / 2, 0, -sx * 6)
    if "soundbar" in lines:  # these bars come with a subwoofer and rear speakers
        small(group("part:soundbar", (fx + 6, -14, 0)), 9.5, 15.5, 12.5)
        for sx in (-1, 1):
            stand(group("part:soundbar", (sx * 62, sofa_y - 12, 0), -sx * 120), 5, 5, 30)
            small(group("part:soundbar", (sx * 62, sofa_y - 12, 30), -sx * 120), 4.5, 8.5, 5)
    sofa(sofa_y)
    if proj:
        slug = lines["display"]["slug"]
        short = (catalog[slug]["specs"].get("throwRatioMin") or 9) < 1
        y, z = (-78, 15) if short else (sofa_y - 30, 40)  # short throw goes on the coffee table
        if not short:
            table(0, y, 44, 15, z)
        table(0, -78 if short else -80, 40, 20, 15)
        place("display", slug, 0, y, z, 180)
    else:
        table(0, -80, 40, 20, 15)


def area(loc, look, size, power, color, name="area", spread=180):
    l = bpy.data.lights.new(name, "AREA")
    l.shape, l.size, l.size_y, l.energy, l.color = "RECTANGLE", size[0], size[1], power, lin(color)[:3]
    l.spread = math.radians(spread)
    o = bpy.data.objects.new(name, l)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    o.visible_camera = False


def lights(night):
    w = bpy.data.worlds.new("w")
    bpy.context.scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    if night:
        bg.inputs[0].default_value, bg.inputs[1].default_value = lin("#5650c0"), 0.28
        area((60, -330, 260), (0, -60, 20), (200, 120), 4.5e5, "#7a74ff")
        area((230, -60, 170), (0, -110, 20), (60, 60), 2.2e5, "#8f7dff", "rim")
        area((20, -150, 150), (0, -14, 24), (110, 20), 0.75e5, "#b9b0ff", "front", 65)
    else:
        bg.inputs[0].default_value, bg.inputs[1].default_value = lin("#dcdcff"), 0.46
        area((190, -230, 250), (-10, -60, 20), (70, 70), 1.9e6, "#ffeeda", "key")
        area((-60, -300, 220), (0, -40, 40), (220, 120), 2.2e5, "#cfd4ff", "fill")


def camera():
    c = bpy.data.cameras.new("cam")
    o = bpy.data.objects.new("cam", c)
    bpy.context.scene.collection.objects.link(o)
    az, el, dist = math.radians(20), math.radians(20), 760
    target = Vector((1, -66, 38))
    o.location = target + Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))) * dist
    o.rotation_euler = (target - o.location).to_track_quat("-Z", "Y").to_euler()
    c.lens_unit, c.angle, c.clip_end = "FOV", math.radians(23), 5000
    bpy.context.scene.camera = o
    return o


def spots(cam):
    """The picture-space box (0..1, from the top left) of each part, one per placed unit."""
    sc = bpy.context.scene
    bpy.context.view_layer.update()
    out = {}
    for g in [o for o in sc.objects if o.name.startswith("part:")]:
        pts = [world_to_camera_view(sc, cam, o.matrix_world @ Vector(c)) for o in g.children if not o.hide_render for c in o.bound_box]
        if pts:
            x, y = [p.x for p in pts], [1 - p.y for p in pts]
            b = [round(v, 4) for v in (min(x), min(y), max(x), max(y))]
            out.setdefault(g.name.split(":")[1].split(".")[0], []).append(b)
    return out


only = [s for s in A.only.split(",") if s]
for plan in plans:
    key = f"{plan['display']}-{plan['budget']}"
    if only and key not in only:
        continue
    for look in A.look.split(","):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        kit._mats.clear()
        night = look == "night"
        room(night)
        furnish(plan, os.path.join(ROOT, "scripts/scene/still.webp"), night)
        lights(night)
        cam = camera()
        sc = bpy.context.scene
        r = sc.render
        r.engine = "CYCLES"
        r.film_transparent = True
        r.resolution_x, r.resolution_y, r.resolution_percentage = A.width, round(A.width / ASPECT), 100
        r.threads_mode, r.threads = "FIXED", A.threads
        r.image_settings.file_format, r.image_settings.color_mode = "PNG", "RGBA"
        cy = sc.cycles
        cy.device, cy.samples, cy.use_adaptive_sampling, cy.adaptive_threshold = "CPU", A.samples, True, 0.02
        cy.use_denoising, cy.denoiser = True, "OPENIMAGEDENOISE"
        cy.max_bounces, cy.sample_clamp_indirect, cy.caustics_reflective, cy.caustics_refractive = 6, 6, False, False
        sc.view_settings.view_transform = "AgX"
        sc.view_settings.look = "AgX - Medium High Contrast"
        sc.view_settings.exposure = 0.0
        r.filepath = os.path.join(A.out, f"{key}-{look}.png")
        bpy.ops.render.render(write_still=True)
        json.dump(spots(cam), open(os.path.join(A.out, f"{key}.json"), "w"))
        print("rendered", key, look, flush=True)
