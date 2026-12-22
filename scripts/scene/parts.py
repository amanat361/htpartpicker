"""The parts in the homepage builds, modelled from catalog dimensions and each product's own driver layout."""
from kit import *


def M_():
    return {
        "black": mat("ash", "#1b1b1e", 0.5, grain="wood", scale=3, bump=0.25),
        "satin": mat("satin", "#19191c", 0.38),
        "plastic": mat("plastic", "#121214", 0.42),
        "dark": mat("darkcone", "#26262a", 0.45),
        "ring": mat("ring", "#1c1c1f", 0.3, 0.4),
        "silver": mat("silver", "#c9cbd0", 0.25, 1.0),
        "copper": mat("copper", "#d0793f", 0.27, 1.0),
        "copperring": mat("copperring", "#b0673a", 0.3, 1.0),
        "grey": mat("greycone", "#a7a9ae", 0.3, 0.7),
        "svs": mat("svscone", "#5b5d63", 0.38, 0.6),
        "gloss": mat("gloss", "#0a0a0c", 0.08, coat=1.0),
        "grille": mat("grille", "#17171a", 0.95, grain="noise", scale=9, bump=0.5),
        "espresso": mat("espresso", "#4a3228", 0.5, grain="wood", scale=3, bump=0.2),
        "white": mat("whiteplastic", "#e9e9ec", 0.4),
        "steel": mat("steel", "#5c6472", 0.4, 0.5),
        "display": mat("display", "#7fd8c9", 0.4, emit=2.0),
        "glass": mat("lens", "#0b1020", 0.03, coat=1.0),
    }


def feet(g, m, w, d, h=0.6, r=0.7, inset=1.4):
    for sx in (-1, 1):
        for sy in (-1, 1):
            box(g, m, r * 2, r * 2, h, sx * (w / 2 - inset), sy * (d / 2 - inset), 0, r=0.2)


def elac(g, w, h, d, woofers, tz, wd, center=False):
    m = M_()
    b = box(g, m["black"], w, d, h, r=0.18)
    f = -d / 2
    for x, z in woofers:
        woofer(g, b, at(x, f, z), wd, m["dark"], m["ring"], cap_r=0.34)
        lathe(g, m["silver"], [(wd * 0.425, 0.02), (wd * 0.432, -0.1), (wd * 0.445, -0.1), (wd * 0.45, 0.02)], at(x, f, z))
    r = min(w, h) * 0.3 if not center else 2.2
    dome(g, at(0, f, tz), 1.1, m["plastic"], m["silver"], r)
    box(g, m["silver"], 1.1, 0.12, 0.5, 0, f - 0.05, 0.5, r=0.03)


def klipsch(g, w, h, d, woofers, hz, hs, wd, body=None, top=False):
    m = M_()
    b = box(g, m["black"], w, d, h, r=0.1)
    f = -d / 2
    horn(g, b, at(0, f, hz), hs, hs, m["plastic"], m["silver"])
    for x, z in woofers:
        woofer(g, b, at(x, f, z), wd, m["copper"], m["copperring"], cap_r=0.36)
    if top:
        T = at(0, -d * 0.12, h, 90)
        cut(b, T, rect=(w * 0.8, d * 0.62), depth=1.6)
        box(g, m["plastic"], w * 0.8, d * 0.62, 0.3, 0, -d * 0.12, h - 1.6, r=0)
        woofer(g, b, at(0, -d * 0.25, h - 1.3, 70), 5.6, m["copper"], m["ring"], cap_r=0.36)
        horn(g, b, at(0, d * 0.08, h - 1.0, 70), 4.6, 4.6, m["plastic"], m["silver"], 1.2)


def polk(g, w, h, d, woofers, tz, wd):
    m = M_()
    b = box(g, m["black"], w, d, h, r=0.12)
    f = -d / 2
    for x, z in woofers:
        woofer(g, b, at(x, f, z), wd, m["grey"], m["ring"], cap=m["dark"], cap_r=0.36)
    box(g, m["plastic"], 4.6, 0.16, 3.0, 0, f, tz - 1.5, r=0.3)
    dome(g, at(0, f - 0.1, tz), 1.0, m["dark"], m["grey"], 1.2)


def svs(g, w, h, d, cone_d, ports=0, gloss=False):
    m = M_()
    b = box(g, m["gloss"] if gloss else m["black"], w, d - 1, h - 1, 0, 0.5, 1, r=1.0, seg=6)
    p = box(g, m["gloss"] if gloss else m["satin"], w - 0.5, 1.2, h - 1.5, 0, -d / 2 + 0.6, 1.25, r=0.5, seg=4)
    f, mid = -d / 2, 1 + (h - 1) / 2
    z = mid + (h * 0.15 if ports else 0)
    woofer(g, p, at(0, f, z), cone_d, m["svs"], m["silver"], cap=m["dark"], cap_r=0.5)
    cut(b, at(0, f, z), r=cone_d * 0.45, depth=cone_d * 0.42)
    for i in range(ports):
        pd = min(4.4, (w - 3) / ports - 0.8)
        x = (i - (ports - 1) / 2) * (pd + 1.0)
        port(g, p, at(x, f, 1 + h * 0.17), pd, m["ring"])
        cut(b, at(x, f, 1 + h * 0.17), r=pd * 0.46, depth=8)
    for sx in (-1, 1):
        for zz in (2.6, h - 1.6):
            lathe(g, m["silver"], [(0.32, 0.0), (0.3, -0.12), (0, -0.14)], at(sx * (w / 2 - 1.5), f, zz), seg=20)
    feet(g, m["plastic"], w, d, 1.0)


def module(g, w, h, d, cone, ring, body, klip):
    """An up-firing module: low at the front, the face tipped back."""
    m = M_()
    lo = h * 0.42
    b = prism(g, m[body], [(-d / 2, 0), (d / 2, 0), (d / 2, h), (d * 0.3, h), (-d / 2, lo)], w)
    run, rise = d * 0.8, h - lo
    tilt = math.degrees(math.atan2(run, rise))
    P = lambda t: at(0, -d / 2 + run * t, lo + rise * t, tilt)
    if klip:
        woofer(g, b, P(0.33), 5.2, m[cone], m[ring], cap_r=0.36)
        horn(g, b, P(0.8), 4.2, 3.2, m["plastic"], m["silver"], 1.2)
    else:
        woofer(g, b, P(0.4), 4.4, m[cone], m[ring], cap_r=0.36)
        dome(g, P(0.84), 0.8, m["plastic"], m["silver"], 1.3)


def screen_mat(img, strength, glow):
    """The film still: `strength` is what the camera sees, `glow` what lights the room."""
    k = "screen"
    from kit import _mats

    if k in _mats:
        return _mats[k]
    m = bpy.data.materials.new(k)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    n.clear()
    t, e, o = n.new("ShaderNodeTexImage"), n.new("ShaderNodeEmission"), n.new("ShaderNodeOutputMaterial")
    t.image = bpy.data.images.load(img)
    lp, mx = n.new("ShaderNodeLightPath"), n.new("ShaderNodeMix")
    mx.inputs[2].default_value, mx.inputs[3].default_value = glow, strength
    l.new(lp.outputs["Is Camera Ray"], mx.inputs[0])
    l.new(mx.outputs[0], e.inputs["Strength"])
    l.new(t.outputs["Color"], e.inputs["Color"])
    l.new(e.outputs["Emission"], o.inputs["Surface"])
    _mats[k] = m
    return m


def picture(g, m, w, h, y, z):
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new()
    v = [bm.verts.new(p) for p in ((-w / 2, y, z), (w / 2, y, z), (w / 2, y, z + h), (-w / 2, y, z + h))]
    f = bm.faces.new(v)
    for lp, c in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        lp[uv].uv = c
    return obj(bm, "picture", g, m)


def tv(g, w, h, pic):
    m = M_()
    box(g, m["satin"], w * 0.96, 1.4, h * 0.96, 0, -0.9, h * 0.02, r=0.3)
    box(g, m["gloss"], w, 0.35, h, 0, -1.75, 0, r=0.12)
    picture(g, pic, w - 0.5, h - 0.7, -1.94, 0.45)


def pscreen(g, w, h, pic, motorized):
    m = M_()
    b = 1.2 if motorized else 2.4
    if motorized:
        box(g, m["white"], w + 8, 5, 5, 0, -2.6, h + 2 * b + 0.5, r=0.6)
        box(g, m["satin"], w + 2 * b, 0.12, h + 2 * b + 1, 0, -2.6, 0, r=0)
        box(g, m["plastic"], w + 2 * b + 0.6, 0.8, 0.8, 0, -2.6, -0.8, r=0.3)
        picture(g, pic, w, h, -2.72, b)
    else:
        box(g, mat("velvet", "#0c0c0e", 0.95), w + 2 * b, 1.5, h + 2 * b, 0, -0.75, 0, r=0.15)
        picture(g, pic, w, h, -1.56, b)


def receiver(g, w, h, d, knobs, big=1.05):
    m = M_()
    box(g, m["satin"], w, d - 0.5, h - 0.7, 0, 0.25, 0.7, r=0.12)
    box(g, m["satin"], w, 0.5, h - 0.8, 0, -d / 2 + 0.2, 0.75, r=0.15)
    f = -d / 2 - 0.05
    box(g, m["gloss"], w * 0.5, 0.12, h * 0.24, 0, f, h * 0.58, r=0.05)
    box(g, m["display"], w * 0.2, 0.1, h * 0.05, 0, f - 0.05, h * 0.69, r=0)
    for x, r in knobs:
        lathe(g, m["ring"], [(r, 0.1), (r, -0.9), (r * 0.92, -1.0), (0, -1.0)], at(x * w / 2, f, h * 0.58), seg=48)
        lathe(g, m["silver"], [(r * 1.08, 0.05), (r * 1.08, -0.15), (r, -0.15)], at(x * w / 2, f, h * 0.58), seg=48)
    feet(g, m["plastic"], w, d, 0.75)


def slab(g, w, h, d, led=None):
    m = M_()
    box(g, m["satin"], w, d, h - 0.5, 0, 0, 0.5, r=0.15)
    box(g, m["gloss"], w * 0.96, 0.1, h * 0.14, 0, -d / 2 - 0.03, h * 0.5, r=0)
    if led:
        box(g, mat("led", "#5aa0ff", emit=4.0), 0.35, 0.12, 0.35, 0, -d / 2 - 0.08, h * 0.3, r=0.1)
    feet(g, m["plastic"], w, d, 0.55)


def projector(g, kind):
    m = M_()
    if kind == "jvc":
        w, h, d = 19.7, 9.2, 19.5
        b = box(g, m["satin"], w, d, h - 0.6, 0, 0, 0.6, r=2.2, seg=6)
        lens(g, b, at(0, d / 2, 0.6 + (h - 0.6) / 2), 5.4)
    elif kind == "xgimi":
        w, h, d = 11.5, 9.6, 7.5
        b = box(g, m["steel"], w, d, h - 1.2, 0, 0, 1.2, r=0.7, seg=5)
        box(g, m["gloss"], w - 0.8, 0.2, 2.8, 0, d / 2, h - 3.5, r=0.2)
        lens(g, b, at(3.6, d / 2 + 0.1, h - 2.1), 2.2)
        box(g, m["steel"], w + 1.6, 3, 0.6, 0, 0, 0, r=0.25)
        for s in (-1, 1):
            box(g, m["steel"], 0.6, 2, h * 0.6, s * (w / 2 + 0.5), 0, 0.2, r=0.2)
    else:
        w, h, d = 12.4, 4.7, 9.6
        b = box(g, m["white"], w, d, h - 0.5, 0, 0, 0.5, r=0.7, seg=5)
        if kind == "benq":
            box(g, m["steel"], w - 0.6, 0.2, h - 1.3, 0, d / 2, 0.9, r=0.2)
        lens(g, b, at(2.6, d / 2 + 0.05, 0.5 + (h - 0.5) / 2), 3.0)
    feet(g, m["plastic"], w, d, 0.7)


def lens(g, b, M, dia):
    """Projectors point at the screen, so the lens looks along +Y."""
    m = M_()
    F = M @ Matrix.Rotation(math.pi, 4, "Z")
    R = dia / 2
    cut(b, F, r=R * 0.92, depth=1.4)
    lathe(g, m["ring"], [(R * 0.8, 0.8), (R * 0.85, -0.25), (R, -0.3), (R * 1.02, 0.1)], F)
    lathe(g, m["glass"], [(R * 0.82, 0.3), (R * 0.5, 0.1), (0, 0.0)], F)


def soundbar(g, w, h=2.7, d=5):
    m = M_()
    box(g, m["grille"], w, d, h, r=0.5, seg=5)
    box(g, m["satin"], w * 0.7, d * 0.7, 0.06, 0, 0.3, h, r=0)


def stand(g, w, d, h):
    m = M_()
    box(g, m["satin"], w + 2.5, d + 2, 0.7, r=0.2)
    box(g, m["satin"], 2.2, 2.6, h - 1.1, 0, 0.6, 0.6, r=0.2)
    box(g, m["satin"], w * 0.85, d * 0.8, 0.45, 0, 0, h - 0.45, r=0.1)


def small(g, w, h, d):
    box(g, M_()["grille"], w, d, h, r=0.4, seg=4)


# slug: (width, height, depth, build)
def _e(*a, **k): return lambda g, w, h, d: elac(g, w, h, d, *a, **k)
def _k(*a, **k): return lambda g, w, h, d: klipsch(g, w, h, d, *a, **k)


def jbl_b(g, w, h, d):
    m = M_()
    b = box(g, m["espresso"], w, d, h, r=0.12)
    p = box(g, m["plastic"], w - 0.1, 0.5, h - 0.1, 0, -d / 2, 0.05, r=0.12)
    f = -d / 2 - 0.25
    for t in (b, p): cut(t, at(0, f, h * 0.76), rect=(5.7, 3.7), depth=2.7)
    horn(g, p, at(0, f, h * 0.76), 5.9, 3.9, m["plastic"], m["silver"])
    woofer(g, p, at(0, f, h * 0.34), 5.2, m["dark"], m["ring"], cap_r=0.4)
    cut(b, at(0, f, h * 0.34), r=2.35, depth=2.2)


def jbl_c(g, w, h, d):
    m = M_()
    b = box(g, m["black"], w, d, h, r=0.12)
    f = -d / 2
    horn(g, b, at(0, f, h / 2), 6.0, 3.6, m["plastic"], m["silver"])
    for x in (-11.4, -6.2, 6.2, 11.4): woofer(g, b, at(x, f, h / 2), 4.9, m["dark"], m["ring"], cap_r=0.4)


def sony_c(g, w, h, d):
    m = M_()
    b = box(g, m["black"], w, d, h, r=0.12)
    for x in (-5.7, 5.7): woofer(g, b, at(x, -d / 2, h / 2), 4.5, m["dark"], m["ring"], cap_r=0.42)
    dome(g, at(0, -d / 2, h / 2), 1.0, m["plastic"], m["dark"], 2.0)


def ksub_grille(g, w, h, d):
    m = M_()
    b = box(g, m["black"], w, d - 1.2, h - 1, 0, 0.6, 1, r=0.3)
    cut(b, at(0, -d / 2 + 1.2, 2.4), rect=(w * 0.9, 1.5), depth=6)
    box(g, m["grille"], w - 0.4, 1.2, h - 4.4, 0, -d / 2 + 0.6, 4.0, r=0.4)
    lathe(g, m["copper"], [(0.45, 0), (0.4, -0.1), (0, -0.1)], at(0, -d / 2 - 0.02, h - 1.6), seg=24)
    feet(g, m["plastic"], w, d, 1.0)


def ksub_cone(g, w, h, d):
    m = M_()
    b = box(g, m["black"], w, d, h - 1, 0, 0, 1, r=0.4)
    woofer(g, b, at(0, -d / 2, h * 0.53), 13.4, m["copper"], m["ring"], cap_r=0.4)
    feet(g, m["plastic"], w, d, 1.0)


def box_sub(g, w, h, d, cone=None):
    m = M_()
    b = box(g, m["black"], w, d, h - 1.4, 0, 0, 1.4, r=0.25)
    if cone:
        woofer(g, b, at(0, -d / 2, h * 0.54), cone, m["dark"], m["ring"], cap_r=0.42)
    else:
        box(g, m["grille"], w - 0.5, 0.7, h - 2.2, 0, -d / 2 - 0.2, 1.8, r=0.3)
    feet(g, m["plastic"], w, d, 1.4, 1.0)


RECEIVERS = {
    "onkyo-tx-nr6100": (17.1, 6.8, 14.9, [(0.82, 1.15)]),
    "onkyo-tx-rz50": (17.1, 7.9, 15.7, [(0.78, 1.35), (-0.86, 0.45), (-0.7, 0.45)]),
    "yamaha-rx-v6a": (17.1, 6.75, 14.9, [(0.3, 1.5)]),
    "denon-avr-x6800h": (17.1, 6.6, 14.9, [(0.84, 1.1), (-0.84, 1.1)]),
}

PARTS = {
    "elac-debut-3-db53": (6.8, 12.2, 10.5, _e([(0, 4.4)], 9.4, 6.0)),
    "elac-debut-3-db63": (7.7, 13.3, 11.7, _e([(0, 4.9)], 10.3, 7.0)),
    "elac-debut-3-df53": (6.8, 40.6, 9.7, _e([(0, 21), (0, 26.9), (0, 32.4)], 37.4, 5.7)),
    "elac-debut-3-dc53": (19, 6.8, 9.2, _e([(-5.9, 3.4), (5.9, 3.4)], 3.6, 5.8, center=True)),
    "elac-debut-3-da43": (6.8, 6.7, 9.7, lambda g, w, h, d: module(g, w, h, d, "dark", "ring", "black", False)),
    "klipsch-reference-premiere-rp-6103m": (7.95, 15.75, 13, _k([(0, 5.0)], 11.8, 6.6, 7.0)),
    "klipsch-reference-premiere-rp-8203f": (10.84, 43.1, 18.25, _k([(0, 18.6), (0, 27.6)], 36.8, 8.4, 8.6)),
    "klipsch-reference-premiere-rp-8263fa": (10.84, 43.1, 20.8, _k([(0, 18.6), (0, 27.6)], 36.4, 8.4, 8.6, top=True)),
    "klipsch-rp-5403c": (32.06, 7.0, 13, _k([(-12.6, 3.5), (-6.8, 3.5), (6.8, 3.5), (12.6, 3.5)], 3.5, 5.6, 5.5)),
    "klipsch-rp-5103sa-iii": (6.9, 7.2, 11, lambda g, w, h, d: module(g, w, h, d, "copper", "copperring", "black", True)),
    "jbl-stage-2-240b": (6.9, 10.7, 8.5, jbl_b),
    "jbl-stage-245c": (29.1, 6.1, 8.5, jbl_c),
    "polk-monitor-xt20": (7.5, 13, 11, lambda g, w, h, d: polk(g, w, h, d, [(0, 4.9)], 10.6, 6.6)),
    "polk-monitor-xt60": (7.5, 36.4, 9.1, lambda g, w, h, d: polk(g, w, h, d, [(0, 14.5), (0, 21.3), (0, 28)], 33, 6.5)),
    "sony-ss-cs8m2": (17, 5.75, 8.75, sony_c),
    "klipsch-rp-1200sw": (17, 18.9, 20, ksub_grille),
    "klipsch-rp-1400csw": (16.6, 17.5, 16.6, ksub_cone),
    "polk-monitor-xt-mxt10": (11.9, 15.7, 16.6, box_sub),
    "sony-sa-cs9m2": (11.6, 13.6, 14.6, lambda g, w, h, d: box_sub(g, w, h, d, 9.6)),
    "svs-pb-3000-revolution": (18.3, 21.9, 24.7, lambda g, w, h, d: svs(g, w, h, d, 13, 2)),
    "svs-pb-5000-revolution": (20.5, 23.4, 28.7, lambda g, w, h, d: svs(g, w, h, d, 14, 3)),
    "svs-pb17-ultra-revolution": (21.7, 25, 29.3, lambda g, w, h, d: svs(g, w, h, d, 15.5, 3, True)),
    "svs-sb-3000-revolution": (15.2, 15.6, 16.8, lambda g, w, h, d: svs(g, w, h, d, 12.4)),
    "svs-sb-5000-revolution": (17.8, 18.3, 19.5, lambda g, w, h, d: svs(g, w, h, d, 14.6)),
    "hisense-ax5140q": (42.9, 2.7, 4.5, lambda g, w, h, d: soundbar(g, w, h, d)),
    "lg-s90tr": (49.2, 2.5, 5.3, lambda g, w, h, d: soundbar(g, w, h, d)),
    "emotiva-basx-a5-plus": (17, 4.25, 15.5, lambda g, w, h, d: slab(g, w, h, d)),
    "emotiva-xpa-5-gen3": (17, 8, 17, lambda g, w, h, d: slab(g, w, h, d, True)),
    "panasonic-dp-ub420": (12.6, 1.9, 7.6, lambda g, w, h, d: slab(g, w, h, d)),
    "panasonic-dp-ub9000": (16.9, 3.2, 12, lambda g, w, h, d: slab(g, w, h, d)),
    "roku-ultra-4850r": (4.9, 1.0, 4.9, small),
    **{k: (w, h, d, (lambda kn: lambda g, w, h, d: receiver(g, w, h, d, kn))(kn)) for k, (w, h, d, kn) in RECEIVERS.items()},
}
PROJECTORS = {"optoma-uhd35stx": "optoma", "benq-tk710sti": "benq", "xgimi-horizon-30-max": "xgimi", "jvc-dla-nz700": "jvc"}
