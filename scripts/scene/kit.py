"""Modelling helpers for the homepage room. One Blender unit is one inch; parts face -Y, stand on z=0."""
import math
import bpy, bmesh
from mathutils import Matrix, Vector


def lin(h):
    h = h.lstrip("#")
    c = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1.0,)


_mats = {}


def mat(name, color="#808080", rough=0.5, metal=0.0, grain=None, scale=1.0, bump=0.0, coat=0.0, emit=0.0, sheen=0.0):
    """A principled material. grain='wood' streaks along local Z, 'plank' along Y, 'noise' is fabric or plaster."""
    if name in _mats:
        return _mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n["Principled BSDF"]
    b.inputs["Base Color"].default_value = lin(color)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Sheen Weight"].default_value = sheen
    if emit:
        b.inputs["Emission Color"].default_value = lin(color)
        b.inputs["Emission Strength"].default_value = emit
    if grain:
        tc, mp, nz = n.new("ShaderNodeTexCoord"), n.new("ShaderNodeMapping"), n.new("ShaderNodeTexNoise")
        s = {"wood": (1.6, 1.6, 0.07), "plank": (1.2, 0.05, 1.2), "woodx": (0.06, 1.4, 1.4), "noise": (1, 1, 1)}[grain]
        mp.inputs["Scale"].default_value = tuple(x * scale for x in s)
        nz.inputs["Detail"].default_value = 6
        nz.inputs["Scale"].default_value = 1.0
        l.new(tc.outputs["Object"], mp.inputs["Vector"])
        l.new(mp.outputs["Vector"], nz.inputs["Vector"])
        r = n.new("ShaderNodeValToRGB")
        c = lin(color)
        k = {"noise": 0.16, "plank": 0.24}.get(grain, 0.42)
        r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = 0.32, 0.68
        r.color_ramp.elements[0].color = tuple(x * (1 - k) for x in c[:3]) + (1,)
        r.color_ramp.elements[1].color = tuple(min(1, x * (1 + k)) for x in c[:3]) + (1,)
        l.new(nz.outputs["Fac"], r.inputs["Fac"])
        l.new(r.outputs["Color"], b.inputs["Base Color"])
        if bump:
            bp = n.new("ShaderNodeBump")
            bp.inputs["Strength"].default_value = bump
            bp.inputs["Distance"].default_value = 0.2
            l.new(nz.outputs["Fac"], bp.inputs["Height"])
            l.new(bp.outputs["Normal"], b.inputs["Normal"])
    _mats[name] = m
    return m


def group(name, loc=(0, 0, 0), rot=0.0):
    e = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(e)
    e.location, e.rotation_euler = loc, (0, 0, math.radians(rot))
    return e


def obj(bm, name, parent, m, matrix=None, smooth=False):
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    if m:
        me.materials.append(m)
    o.parent = parent
    if matrix is not None:
        o.matrix_local = matrix
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    return o


def bevel(o, w, seg=3):
    if w > 0:
        b = o.modifiers.new("bevel", "BEVEL")
        b.width, b.segments, b.limit_method, b.harden_normals = w, seg, "ANGLE", False
        for p in o.data.polygons:
            p.use_smooth = True
        o.modifiers.new("wn", "WEIGHTED_NORMAL").keep_sharp = True
    return o


def box(parent, m, w, d, h, x=0, y=0, z=0, r=0.12, seg=3, matrix=None, name="box"):
    """A box with its bottom centre at (x, y, z)."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(x, y, z + h / 2), verts=bm.verts)
    return bevel(obj(bm, name, parent, m, matrix), min(r, w / 2.1, d / 2.1, h / 2.1), seg)


def prism(parent, m, pts, w, r=0.12, name="prism"):
    """A side profile [(y, z)...] extruded across X."""
    bm = bmesh.new()
    a = [bm.verts.new((-w / 2, y, z)) for y, z in pts]
    b = [bm.verts.new((w / 2, y, z)) for y, z in pts]
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    for i in range(len(pts)):
        j = (i + 1) % len(pts)
        bm.faces.new((a[j], a[i], b[i], b[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bevel(obj(bm, name, parent, m), r)


def lathe(parent, m, profile, matrix, seg=72, name="lathe"):
    """Spin [(radius, depth)...] about the face normal. Depth runs into the cabinet (+Y in face space)."""
    bm = bmesh.new()
    rings = []
    for r, y in profile:
        if r < 1e-4:
            rings.append([bm.verts.new((0, y, 0))])
        else:
            rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / seg), y, r * math.sin(2 * math.pi * i / seg))) for i in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            if len(a) == 1 and len(b) > 1:
                bm.faces.new((a[0], b[i], b[j]))
            elif len(b) == 1 and len(a) > 1:
                bm.faces.new((a[i], a[j], b[0]))
            elif len(a) > 1:
                bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj(bm, name, parent, m, matrix, smooth=True)


def cut(target, matrix, r=None, rect=None, depth=3.0):
    """Subtract a round or rectangular hole at a face position."""
    bm = bmesh.new()
    if rect:
        bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.scale(bm, vec=(rect[0], depth * 2, rect[1]), verts=bm.verts)
    else:
        bmesh.ops.create_cone(bm, cap_ends=True, segments=72, radius1=r, radius2=r, depth=depth * 2)
        bmesh.ops.rotate(bm, matrix=Matrix.Rotation(math.pi / 2, 3, "X"), verts=bm.verts)
    c = obj(bm, "cutter", target.parent, None, matrix)
    c.hide_render = True
    c.hide_viewport = False
    c.display_type = "WIRE"
    mod = target.modifiers.new("cut", "BOOLEAN")
    mod.object, mod.operation, mod.solver = c, "DIFFERENCE", "EXACT"


def at(x, y, z, tilt=0.0):
    """Face space: origin on the baffle, +Y into the cabinet. tilt leans the face back (degrees, 90 faces up)."""
    return Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(-tilt), 4, "X")


def woofer(parent, body, M, dia, cone, ring, cap=None, cap_r=0.3, trim=0.0):
    """A cone driver: trim ring, rubber surround, cone and dust cap. dia is the frame diameter in inches."""
    R = dia / 2
    rubber = mat("rubber", "#111113", 0.55)
    cut(body, M, r=R * 0.9, depth=R * 0.75)
    lathe(parent, ring, [(R * 0.86, 0.35), (R * 0.88, -0.06), (R * 0.93, -0.16 - trim), (R * 1.0, -0.12 - trim), (R * 1.01, 0.05)], M)
    s = [(R * (0.86 - 0.15 * t), 0.12 - 0.05 * R * math.sin(math.pi * t) - 0.02) for t in [i / 10 for i in range(11)]]
    lathe(parent, rubber, s, M)
    lathe(parent, cone, [(R * 0.72, 0.1), (R * 0.55, 0.1 + R * 0.16), (R * 0.36, 0.1 + R * 0.33), (R * cap_r * 0.95, 0.1 + R * 0.38), (R * 0.05, 0.1 + R * 0.4)], M)
    lathe(parent, cap or cone, [(R * cap_r, 0.1 + R * 0.38), (R * cap_r * 0.8, R * 0.3), (R * cap_r * 0.45, R * 0.25), (0, R * 0.235)], M)


def dome(parent, M, dia, plate, metal, plate_r):
    lathe(parent, plate, [(plate_r, 0.05), (plate_r, -0.1), (plate_r * 0.96, -0.14), (dia * 0.95, 0.06), (dia * 0.6, 0.22)], M)
    lathe(parent, metal, [(dia * 0.62, 0.22), (dia * 0.5, 0.12), (dia * 0.3, -0.02), (0, -0.08)], M)


def horn(parent, body, M, w, h, m, metal, depth=2.4):
    """A rectangular waveguide flaring out from a small tweeter."""
    cut(body, M, rect=(w * 0.97, h * 0.97), depth=depth + 0.3)
    bm = bmesh.new()
    rings, N, K = [], 14, 64
    for i in range(N + 1):
        t = i / N
        f = t**2.2
        a, b, p = 0.55 + (w / 2 - 0.55) * f, 0.55 + (h / 2 - 0.55) * f, 2 + 7 * t
        ring = []
        for k in range(K):
            th = 2 * math.pi * k / K
            c, s = math.cos(th), math.sin(th)
            q = (abs(c) ** p + abs(s) ** p) ** (-1 / p)
            ring.append(bm.verts.new((a * c * q, depth * (1 - t) - 0.04, b * s * q)))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for k in range(K):
            j = (k + 1) % K
            bm.faces.new((a[k], a[j], b[j], b[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj(bm, "horn", parent, m, M, smooth=True)
    lathe(parent, metal, [(0.6, depth + 0.02), (0.4, depth - 0.12), (0, depth - 0.22)], M)


def port(parent, body, M, dia, m):
    R = dia / 2
    cut(body, M, r=R * 0.92, depth=7)
    lathe(parent, m, [(R * 1.12, 0.05), (R * 1.08, -0.1), (R * 0.95, -0.02), (R * 0.8, 0.6), (R * 0.74, 2), (R * 0.74, 7)], M)


def cushion(parent, m, w, d, h, x, y, z, puff=0.6, tilt=0.0):
    """A soft box: heavy bevel, gently inflated."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=7, use_grid_fill=True)
    for v in bm.verts:
        p = v.co * 2
        k = (1 - p.x**4) * (1 - p.y**4), (1 - p.y**4) * (1 - p.z**4), (1 - p.x**4) * (1 - p.z**4)
        v.co = Vector((p.x * w / 2 + p.x * puff * k[1], p.y * d / 2 + p.y * puff * k[2], p.z * h / 2 + p.z * puff * k[0]))
    M = Matrix.Translation((x, y, z + h / 2)) @ Matrix.Rotation(math.radians(tilt), 4, "X")
    o = bevel(obj(bm, "cushion", parent, m, M), min(w, d, h) * 0.24, 5)
    o.modifiers["bevel"].angle_limit = math.radians(50)
    return o
