"""Things in the homepage room: products as the live room draws them, plus screens and stands."""
import base64, json, os
import numpy as np
import kit
from kit import *

FONT = "/usr/share/fonts/truetype/liberation/LiberationSans-%s.ttf"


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


def screen_mat(img, strength, glow):
    """The film still: `strength` is what the camera sees, `glow` what lights the room."""
    k = "screen"
    if k in kit._mats:
        return kit._mats[k]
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
    kit._mats[k] = m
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


def stand(g, w, d, h):
    m = M_()
    box(g, m["satin"], w + 2.5, d + 2, 0.7, r=0.2)
    box(g, m["satin"], 2.2, 2.6, h - 1.1, 0, 0.6, 0.6, r=0.2)
    box(g, m["satin"], w * 0.85, d * 0.8, 0.45, 0, 0, h - 0.45, r=0.1)


def small(g, w, h, d):
    box(g, M_()["grille"], w, d, h, r=0.4, seg=4)


# What each surface name in lib/room3d/materials.ts looks like here.
SURFACES = {
    "satin": dict(rough=0.5),
    "matte": dict(rough=0.85),
    "gloss": dict(rough=0.18, coat=1.0),
    "metal": dict(rough=0.32, metal=0.9),
    "polished": dict(rough=0.14, metal=1.0),
    "wood": dict(rough=0.5, grain="wood", scale=1.4, bump=0.12),
    "oak": dict(rough=0.5, grain="wood", scale=2.2, bump=0.3),
    "spun": dict(rough=0.36, metal=1.0),
    "cloth": dict(rough=0.95, grain="noise", scale=9, bump=0.3, sheen=0.3),
    "perf": dict(rough=0.6, metal=0.35, grain="noise", scale=9, bump=0.3),
    "soft": dict(rough=0.95, grain="noise", scale=5, bump=0.2),
    "glow": dict(rough=0.6, emit=3.0),
}


def surface(key, wide):
    """'#c68b67 spun' as a material. Grain runs along wide products and up the others."""
    color, kind = (key.split(" ") + ["satin"])[:2]
    look = dict(SURFACES.get(kind, SURFACES["satin"]))
    if wide and look.get("grain") == "wood":
        look["grain"] = "woodx"
    name = f"{key} {wide}"
    fresh = name not in kit._mats
    m = mat(name, color, **look)
    if fresh and kind == "spun":  # brushed in circles: the light stretches across the brushing
        n, l = m.node_tree.nodes, m.node_tree.links
        t = n.new("ShaderNodeTangent")
        t.direction_type, t.uv_map = "UV_MAP", "uv"
        b = n["Principled BSDF"]
        b.inputs["Anisotropic"].default_value = 0.75
        l.new(t.outputs["Tangent"], b.inputs["Tangent"])
    return m


def product(g, model):
    """A drawing from data/scene-renders/models.json (y up, facing +z) turned to stand here (z up, facing -y)."""
    turn = lambda v: np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)
    arr = lambda s, k: np.frombuffer(base64.b64decode(s), np.float32).reshape(-1, k)
    for part in model["meshes"]:
        p, nrm, uv = turn(arr(part["p"], 3)), turn(arr(part["n"], 3)), arr(part["uv"], 2)
        me = bpy.data.meshes.new("part")
        tris = len(p) // 3
        me.vertices.add(len(p))
        me.vertices.foreach_set("co", p.ravel())
        me.loops.add(len(p))
        me.loops.foreach_set("vertex_index", np.arange(len(p), dtype=np.int32))
        me.polygons.add(tris)
        me.polygons.foreach_set("loop_start", np.arange(0, len(p), 3, dtype=np.int32))
        me.uv_layers.new(name="uv").uv.foreach_set("vector", uv.ravel())
        me.update(calc_edges=True)
        me.polygons.foreach_set("use_smooth", np.ones(tris, dtype=bool))
        me.normals_split_custom_set(nrm.tolist())
        me.materials.append(surface(part["key"], model["wide"]))
        o = bpy.data.objects.new("part", me)
        bpy.context.scene.collection.objects.link(o)
        o.parent = g
    for t in model["labels"]:
        a, b, c = [Vector((x, -z, y)) for x, y, z in t["corners"]]  # top left, bottom left, bottom right
        c3 = bpy.data.curves.new("words", "FONT")
        c3.body, c3.align_x, c3.size = t["text"], "CENTER", (a - b).length
        c3.font = bpy.data.fonts.load(FONT % ("Bold" if t["weight"] >= 600 else "Regular"), check_existing=True)
        c3.materials.append(mat("words" + t["color"], t["color"], 0.4, 0.3))
        o = bpy.data.objects.new("words", c3)
        bpy.context.scene.collection.objects.link(o)
        o.parent = g
        X, Y = (c - b).normalized(), (a - b).normalized()
        o.matrix_local = Matrix((X, Y, X.cross(Y))).transposed().to_4x4()
        o.matrix_local.translation = (b + c) / 2 + Y * c3.size * 0.14


_file = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../data/scene-renders/models.json")
MODELS = json.load(open(_file))
# slug: (width, height, depth, build)
PARTS = {k: (*m["size"], (lambda m: lambda g, w, h, d: product(g, m))(m)) for k, m in MODELS.items()}
