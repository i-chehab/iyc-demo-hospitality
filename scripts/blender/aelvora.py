"""
Aelvora — procedural scene generator (fictional resort, IYC concept demo).

Everything here is built from code: geometry, materials, sky and lights.
No external textures, HDRIs, models or scans are used.

Run with Blender's Python module (bpy 5.3) or the Blender binary:

  python scripts/blender/aelvora.py -- --shot hero --time day --width 480 --samples 16 --out /tmp/hero.png
  blender -b -P scripts/blender/aelvora.py -- --shot suite --width 1920 --samples 192 --out renders/suite.png

Shots: hero (pool terrace), suite (interior), dining (pergola table),
       terrace (Terrace Room private terrace), plunge (Cliff Suite plunge pool),
       spa (sea-cave grotto), jetty (private jetty with a wooden boat)
Times: day, night (night = blue-hour lighting with practical lights on)
"""

import argparse
import math
import random
import sys
import time

import bpy
import bmesh
from mathutils import Vector, noise

# ---------------------------------------------------------------- args
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
ap = argparse.ArgumentParser()
ap.add_argument("--shot", default="hero", choices=["hero", "suite", "dining", "terrace", "plunge", "villa", "spa", "jetty"])
ap.add_argument("--time", default="day", choices=["day", "night"])
ap.add_argument("--width", type=int, default=480)
ap.add_argument("--aspect", type=float, default=16 / 9)
ap.add_argument("--samples", type=int, default=16)
ap.add_argument("--threads", type=int, default=4)
ap.add_argument("--out", default="/tmp/aelvora.png")
ap.add_argument("--blend", default="", help="optionally save the .blend for inspection")
args = ap.parse_args(argv)

random.seed(7)
T0 = time.time()
NIGHT = args.time == "night"
# the sea sits far below the clifftop terraces, but at the spa grotto and the jetty it is close
SEA_Z = {"spa": -1.1, "jetty": -0.05}.get(args.shot, -28.0)


def log(*a):
    print(f"[aelvora {time.time() - T0:6.1f}s]", *a, flush=True)


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
coll = scene.collection

# ---------------------------------------------------------------- materials


def new_mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes["Principled BSDF"]
    return m, nt, p


def node(nt, kind, **inputs):
    n = nt.nodes.new(kind)
    for k, v in inputs.items():
        if k in n.inputs:
            n.inputs[k].default_value = v
        else:
            setattr(n, k, v)
    return n


def ramp(nt, fac_socket, stops):
    r = nt.nodes.new("ShaderNodeValToRGB")
    els = r.color_ramp.elements
    els[0].position, els[0].color = stops[0][0], (*stops[0][1], 1)
    els[1].position, els[1].color = stops[-1][0], (*stops[-1][1], 1)
    for pos, col in stops[1:-1]:
        e = els.new(pos)
        e.color = (*col, 1)
    nt.links.new(fac_socket, r.inputs["Fac"])
    return r


def coords(nt, scale=(1, 1, 1)):
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = node(nt, "ShaderNodeMapping")
    mp.inputs["Scale"].default_value = scale
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    return mp.outputs["Vector"]


def add_bump(nt, p, height_socket, strength=0.2, distance=0.02):
    b = node(nt, "ShaderNodeBump", Strength=strength, Distance=distance)
    nt.links.new(height_socket, b.inputs["Height"])
    nt.links.new(b.outputs["Normal"], p.inputs["Normal"])
    return b


def add_haze(m, color, dist, strength=1.0, max_fac=1.0):
    """Cheap aerial perspective: mix toward an emissive haze colour by view distance."""
    nt = m.node_tree
    out = nt.nodes["Material Output"]
    src = out.inputs["Surface"].links[0].from_socket
    cam = nt.nodes.new("ShaderNodeCameraData")
    div = node(nt, "ShaderNodeMath", operation="DIVIDE")
    div.inputs[1].default_value = -dist
    nt.links.new(cam.outputs["View Distance"], div.inputs[0])
    ex = node(nt, "ShaderNodeMath", operation="EXPONENT")
    nt.links.new(div.outputs[0], ex.inputs[0])
    inv = node(nt, "ShaderNodeMath", operation="SUBTRACT")
    inv.inputs[0].default_value = 1.0
    nt.links.new(ex.outputs[0], inv.inputs[1])
    cl = node(nt, "ShaderNodeMath", operation="MULTIPLY")
    cl.inputs[1].default_value = max_fac
    nt.links.new(inv.outputs[0], cl.inputs[0])
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*color, 1)
    em.inputs["Strength"].default_value = strength
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(cl.outputs[0], mix.inputs[0])
    nt.links.new(src, mix.inputs[1])
    nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])


def mat_plaster(name, col=(0.80, 0.76, 0.69), rough=0.92, bump=0.25):
    m, nt, p = new_mat(name)
    v = coords(nt)
    n1 = node(nt, "ShaderNodeTexNoise", Scale=1.6, Detail=6.0, Roughness=0.6)
    nt.links.new(v, n1.inputs["Vector"])
    c2 = tuple(max(0, c * 0.9) for c in col)
    r = ramp(nt, n1.outputs["Fac"], [(0.35, c2), (0.65, col)])
    nt.links.new(r.outputs["Color"], p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = rough
    n2 = node(nt, "ShaderNodeTexNoise", Scale=38.0, Detail=8.0, Roughness=0.7)
    nt.links.new(v, n2.inputs["Vector"])
    add_bump(nt, p, n2.outputs["Fac"], strength=bump, distance=0.01)
    return m


def mat_stone_tiles(name, col=(0.70, 0.63, 0.53), tile=(1.2, 0.6), rough=0.62):
    m, nt, p = new_mat(name)
    v = coords(nt, (1 / tile[0], 1 / tile[1], 1))
    br = node(nt, "ShaderNodeTexBrick", Scale=1.0, **{"Mortar Size": 0.008, "Mortar Smooth": 0.2,
                                                      "Brick Width": 1.0, "Row Height": 1.0, "Bias": 0.0})
    br.offset = 0.5
    br.inputs["Color1"].default_value = (*col, 1)
    br.inputs["Color2"].default_value = (*(c * 0.88 for c in col), 1)
    br.inputs["Mortar"].default_value = (*(c * 0.6 for c in col), 1)
    nt.links.new(v, br.inputs["Vector"])
    vn = coords(nt)
    n1 = node(nt, "ShaderNodeTexNoise", Scale=3.0, Detail=8.0, Roughness=0.65)
    nt.links.new(vn, n1.inputs["Vector"])
    mixn = node(nt, "ShaderNodeMix", data_type="RGBA", blend_type="MULTIPLY")
    mixn.inputs[0].default_value = 0.35
    nt.links.new(br.outputs["Color"], mixn.inputs[6])
    nt.links.new(n1.outputs["Color"], mixn.inputs[7])
    nt.links.new(mixn.outputs[2], p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = rough
    inv = node(nt, "ShaderNodeMath", operation="SUBTRACT")
    inv.inputs[0].default_value = 1.0
    nt.links.new(br.outputs["Fac"], inv.inputs[1])
    add_bump(nt, p, inv.outputs[0], strength=0.35, distance=0.005)
    return m


def mat_simple(name, col, rough=0.5, metal=0.0, spec=0.5, sheen=0.0, coat=0.0, sss=0.0):
    m, nt, p = new_mat(name)
    p.inputs["Base Color"].default_value = (*col, 1)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    p.inputs["Specular IOR Level"].default_value = spec
    p.inputs["Sheen Weight"].default_value = sheen
    p.inputs["Coat Weight"].default_value = coat
    if sss:
        p.inputs["Subsurface Weight"].default_value = sss
        p.inputs["Subsurface Radius"].default_value = (0.3, 0.2, 0.1)
        p.inputs["Subsurface Scale"].default_value = 0.05
    return m


def mat_fabric(name, col, sheen=0.6, rough=0.95, weave=180.0):
    m, nt, p = new_mat(name)
    p.inputs["Base Color"].default_value = (*col, 1)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Sheen Weight"].default_value = sheen
    p.inputs["Sheen Tint"].default_value = (1, 0.97, 0.92, 1)
    v = coords(nt)
    w = node(nt, "ShaderNodeTexWave", wave_type="BANDS", Scale=weave, Distortion=0.5)
    nt.links.new(v, w.inputs["Vector"])
    n = node(nt, "ShaderNodeTexNoise", Scale=4.0, Detail=4.0)
    nt.links.new(v, n.inputs["Vector"])
    add_bump(nt, p, w.outputs["Fac"], strength=0.08, distance=0.003)
    return m


def mat_wood(name, col=(0.28, 0.17, 0.10), rough=0.55, scale=(1.0, 1.0, 18.0)):
    m, nt, p = new_mat(name)
    v = coords(nt, scale)
    w = node(nt, "ShaderNodeTexWave", wave_type="BANDS", Scale=2.2, Distortion=6.0, Detail=4.0)
    nt.links.new(v, w.inputs["Vector"])
    dark = tuple(c * 0.62 for c in col)
    r = ramp(nt, w.outputs["Fac"], [(0.2, dark), (0.8, col)])
    nt.links.new(r.outputs["Color"], p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = rough
    add_bump(nt, p, w.outputs["Fac"], strength=0.06, distance=0.004)
    return m


def mat_terracotta(name="terracotta"):
    m, nt, p = new_mat(name)
    v = coords(nt)
    n1 = node(nt, "ShaderNodeTexNoise", Scale=6.0, Detail=8.0, Roughness=0.6)
    nt.links.new(v, n1.inputs["Vector"])
    r = ramp(nt, n1.outputs["Fac"], [(0.3, (0.36, 0.15, 0.08)), (0.7, (0.55, 0.26, 0.15))])
    nt.links.new(r.outputs["Color"], p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = 0.85
    add_bump(nt, p, n1.outputs["Fac"], strength=0.2, distance=0.01)
    return m


def mat_foliage(name, c1, c2, scale=9.0, bump=0.6):
    m, nt, p = new_mat(name)
    v = coords(nt)
    vo = node(nt, "ShaderNodeTexVoronoi", Scale=scale)
    nt.links.new(v, vo.inputs["Vector"])
    r = ramp(nt, vo.outputs["Distance"], [(0.0, c1), (0.9, c2)])
    nt.links.new(r.outputs["Color"], p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = 0.7
    p.inputs["Subsurface Weight"].default_value = 0.15
    p.inputs["Subsurface Radius"].default_value = (0.2, 0.4, 0.1)
    p.inputs["Subsurface Scale"].default_value = 0.05
    add_bump(nt, p, vo.outputs["Distance"], strength=bump, distance=0.03)
    return m


def mat_rock(name="rock", col=(0.42, 0.37, 0.31)):
    m, nt, p = new_mat(name)
    v = coords(nt)
    n1 = node(nt, "ShaderNodeTexNoise", Scale=0.6, Detail=10.0, Roughness=0.7)
    nt.links.new(v, n1.inputs["Vector"])
    r = ramp(nt, n1.outputs["Fac"], [(0.3, tuple(c * 0.6 for c in col)), (0.55, col), (0.75, (0.6, 0.56, 0.48))])
    nt.links.new(r.outputs["Color"], p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = 0.88
    n2 = node(nt, "ShaderNodeTexNoise", Scale=4.0, Detail=10.0, Roughness=0.75)
    nt.links.new(v, n2.inputs["Vector"])
    add_bump(nt, p, n2.outputs["Fac"], strength=0.8, distance=0.15)
    return m


def mat_water(name="pool_water"):
    m, nt, p = new_mat(name)
    p.inputs["Base Color"].default_value = (0.85, 0.97, 0.96, 1)
    p.inputs["Roughness"].default_value = 0.01
    p.inputs["IOR"].default_value = 1.333
    p.inputs["Transmission Weight"].default_value = 1.0
    v = coords(nt, (1.0, 1.6, 1.0))
    n = node(nt, "ShaderNodeTexNoise", Scale=1.4, Detail=4.0, Roughness=0.5)
    nt.links.new(v, n.inputs["Vector"])
    add_bump(nt, p, n.outputs["Fac"], strength=0.12, distance=0.05)
    # gentle aqua absorption
    vol = nt.nodes.new("ShaderNodeVolumeAbsorption")
    vol.inputs["Color"].default_value = (0.55, 0.9, 0.88, 1)
    vol.inputs["Density"].default_value = 0.25
    nt.links.new(vol.outputs[0], nt.nodes["Material Output"].inputs["Volume"])
    shadow_transparent(m)
    return m


def shadow_transparent(m):
    """Let light through refractive surfaces for shadow rays (fake caustics, keeps pools bright)."""
    nt = m.node_tree
    out = nt.nodes["Material Output"]
    src = out.inputs["Surface"].links[0].from_socket
    lp = nt.nodes.new("ShaderNodeLightPath")
    tp = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(lp.outputs["Is Shadow Ray"], mix.inputs[0])
    nt.links.new(src, mix.inputs[1])
    nt.links.new(tp.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])


def mat_sea(name="sea"):
    m, nt, p = new_mat(name)
    p.inputs["Base Color"].default_value = (0.008, 0.045, 0.07, 1) if not NIGHT else (0.004, 0.012, 0.025, 1)
    p.inputs["Roughness"].default_value = 0.11
    p.inputs["Specular IOR Level"].default_value = 0.55
    v = coords(nt, (0.6, 1.8, 1.0))
    n = node(nt, "ShaderNodeTexNoise", Scale=0.35, Detail=6.0, Roughness=0.62, Distortion=0.4)
    nt.links.new(v, n.inputs["Vector"])
    add_bump(nt, p, n.outputs["Fac"], strength=0.35, distance=0.8)
    return m


def mat_glass(name="glass", tint=(0.95, 0.97, 0.96)):
    m, nt, p = new_mat(name)
    p.inputs["Base Color"].default_value = (*tint, 1)
    p.inputs["Roughness"].default_value = 0.02
    p.inputs["IOR"].default_value = 1.45
    p.inputs["Transmission Weight"].default_value = 1.0
    shadow_transparent(m)
    return m


def mat_tumbler(name="tumbler"):
    m, nt, p = new_mat(name)
    p.inputs["Base Color"].default_value = (0.9, 0.95, 0.94, 1)
    p.inputs["Roughness"].default_value = 0.03
    p.inputs["Alpha"].default_value = 0.18
    p.inputs["Coat Weight"].default_value = 1.0
    return m


def mat_emit(name, col, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        if n.type != "OUTPUT_MATERIAL":
            nt.nodes.remove(n)
    e = nt.nodes.new("ShaderNodeEmission")
    e.inputs["Color"].default_value = (*col, 1)
    e.inputs["Strength"].default_value = strength
    nt.links.new(e.outputs[0], nt.nodes["Material Output"].inputs["Surface"])
    return m


# Shared palette
WARM_LIGHT = (1.0, 0.62, 0.32)
M = {}


def build_materials():
    M["lime"] = mat_plaster("limewash", (0.74, 0.67, 0.56))
    M["lime_warm"] = mat_plaster("limewash_warm", (0.78, 0.66, 0.52))
    M["deck"] = mat_stone_tiles("limestone_deck", (0.58, 0.49, 0.38), (1.2, 0.6))
    M["coping"] = mat_plaster("coping", (0.74, 0.68, 0.58), rough=0.7, bump=0.15)
    M["pooltile"] = mat_stone_tiles("pool_tile", (0.42, 0.66, 0.66), (0.1, 0.1), rough=0.25)
    M["water"] = mat_water()
    M["sea"] = mat_sea()
    M["rock"] = mat_rock()
    M["teak"] = mat_wood("teak", (0.30, 0.18, 0.10))
    M["oak"] = mat_wood("oak_beam", (0.36, 0.25, 0.16), rough=0.7)
    M["linen"] = mat_fabric("linen", (0.80, 0.76, 0.68))
    M["linen_sand"] = mat_fabric("linen_sand", (0.68, 0.58, 0.45))
    M["towel"] = mat_fabric("towel_stripe", (0.18, 0.32, 0.42), weave=60.0)
    M["terracotta"] = mat_terracotta()
    M["cypress"] = mat_foliage("cypress", (0.035, 0.07, 0.03), (0.12, 0.18, 0.08), scale=30, bump=0.3)
    M["olive"] = mat_foliage("olive_leaf", (0.17, 0.20, 0.12), (0.38, 0.41, 0.30), scale=22)
    M["bougain"] = mat_foliage("bougainvillea", (0.30, 0.01, 0.12), (0.62, 0.06, 0.32), scale=26)
    M["agave"] = mat_simple("agave", (0.25, 0.33, 0.27), rough=0.45, sss=0.1)
    M["bark"] = mat_rock("bark", (0.22, 0.19, 0.15))
    M["brass"] = mat_simple("brass", (0.75, 0.55, 0.28), rough=0.3, metal=1.0)
    M["iron"] = mat_simple("iron", (0.04, 0.04, 0.04), rough=0.45, metal=0.8)
    M["ceramic"] = mat_simple("ceramic", (0.82, 0.80, 0.74), rough=0.15, coat=0.6)
    M["ceramic_blue"] = mat_simple("ceramic_blue", (0.08, 0.20, 0.36), rough=0.18, coat=0.6)
    M["glass"] = mat_glass()
    M["tumbler"] = mat_tumbler()
    M["lemon"] = mat_simple("lemon", (0.80, 0.55, 0.05), rough=0.45, sss=0.2)
    M["shadow_int"] = mat_plaster("interior_shadow", (0.42, 0.36, 0.30), rough=0.95)
    M["bed"] = mat_fabric("bed_linen", (0.82, 0.79, 0.73), sheen=0.8)
    M["cotto"] = mat_stone_tiles("cotto_floor", (0.55, 0.34, 0.22), (0.4, 0.4), rough=0.55)
    M["rattan"] = mat_fabric("rattan", (0.55, 0.42, 0.26), sheen=0.2, rough=0.8, weave=260.0)
    M["warm_glow"] = mat_emit("warm_glow", WARM_LIGHT, 7.0 if NIGHT else 0.0)
    M["candle"] = mat_emit("candle_flame", (1.0, 0.55, 0.2), 25.0 if NIGHT else 4.0)
    M["sheer"] = mat_sheer()


def mat_sheer():
    m = bpy.data.materials.new("sheer_curtain")
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        if n.type != "OUTPUT_MATERIAL":
            nt.nodes.remove(n)
    tr = nt.nodes.new("ShaderNodeBsdfTranslucent")
    tr.inputs["Color"].default_value = (0.95, 0.92, 0.86, 1)
    tp = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix = nt.nodes.new("ShaderNodeMixShader")
    mix.inputs[0].default_value = 0.55
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(tp.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], nt.nodes["Material Output"].inputs["Surface"])
    return m


# ---------------------------------------------------------------- geometry helpers


def link(name, me, mat=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    o.location = loc
    o.rotation_euler = rot
    if mat:
        me.materials.append(mat)
    return o


def from_bm(name, bm, mat=None, loc=(0, 0, 0), rot=(0, 0, 0), smooth=False):
    if smooth:
        for f in bm.faces:
            f.smooth = True
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return link(name, me, mat, loc, rot)


def bevel(o, w=0.01, seg=2):
    m = o.modifiers.new("bevel", "BEVEL")
    m.width = w
    m.segments = seg
    m.limit_method = "ANGLE"
    return o


def box(name, center, size, mat, bev=0.012, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    o = from_bm(name, bm, mat, center, rot)
    if bev:
        bevel(o, bev)
    return o


def box_minmax(name, mn, mx, mat, bev=0.012):
    c = [(a + b) / 2 for a, b in zip(mn, mx)]
    s = [abs(b - a) for a, b in zip(mn, mx)]
    return box(name, c, s, mat, bev)


def cyl(name, loc, r, h, mat, seg=32, r2=None, rot=(0, 0, 0), smooth=True, caps=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=caps, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    return from_bm(name, bm, mat, loc, rot, smooth)


def sphere(name, loc, r, mat, sub=3, scale=(1, 1, 1), smooth=True):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    bmesh.ops.scale(bm, vec=Vector(scale), verts=bm.verts)
    return from_bm(name, bm, mat, loc, (0, 0, 0), smooth)


def displace(o, strength=0.2, size=0.5, kind="CLOUDS", depth=2):
    t = bpy.data.textures.new(o.name + "_tex%d" % len(o.modifiers), kind)
    if kind == "CLOUDS":
        t.noise_scale = size
        t.noise_depth = depth
    m = o.modifiers.new("disp%d" % len(o.modifiers), "DISPLACE")
    m.texture = t
    m.strength = strength
    m.mid_level = 0.5
    m.texture_coords = "GLOBAL"
    return o


def arch_prism(name, w, h, depth, seg=20):
    """Arch-shaped cutter, opening in XZ plane, extruded along Y, origin at bottom centre."""
    r = w / 2
    spring = h - r
    pts = [(-r, 0), (r, 0), (r, spring)]
    for i in range(1, seg):
        a = math.pi * i / seg
        pts.append((r * math.cos(a), spring + r * math.sin(a)))
    pts.append((-r, spring))
    bm = bmesh.new()
    vs = [bm.verts.new((x, -depth / 2, z)) for x, z in pts]
    f = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    nv = [g for g in ext["geom"] if isinstance(g, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=(0, depth, 0), verts=nv)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = from_bm(name, bm)
    o.hide_render = True
    o.display_type = "WIRE"
    return o


def cut(target, cutter):
    m = target.modifiers.new("cut_" + cutter.name, "BOOLEAN")
    m.operation = "DIFFERENCE"
    m.object = cutter
    m.solver = "EXACT"
    # keep bevel after booleans
    if "bevel" in target.modifiers:
        bpy.context.view_layer.objects.active = target
        target.modifiers.move(len(target.modifiers) - 1, 0) if False else None
    return m


def grid_terrain(name, x0, x1, y0, y1, nx, ny, hfunc, mat):
    bm = bmesh.new()
    verts = []
    for j in range(ny + 1):
        row = []
        for i in range(nx + 1):
            x = x0 + (x1 - x0) * i / nx
            y = y0 + (y1 - y0) * j / ny
            row.append(bm.verts.new((x, y, hfunc(x, y))))
        verts.append(row)
    for j in range(ny):
        for i in range(nx):
            bm.faces.new((verts[j][i], verts[j][i + 1], verts[j + 1][i + 1], verts[j + 1][i]))
    return from_bm(name, bm, mat, smooth=True)


def fbm(x, y, s=1.0, oct=5):
    return noise.fractal(Vector((x * s, y * s, 0.37)), 0.55, 2.0, oct, noise_basis="PERLIN_NEW")


# ---------------------------------------------------------------- scene pieces


def build_sea():
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=30000)
    o = from_bm("sea", bm, M["sea"], (0, 0, SEA_Z))
    return o


def build_far_land(headland=True):
    hz = (0.62, 0.52, 0.46) if not NIGHT else (0.03, 0.05, 0.09)
    land = mat_rock("far_land", (0.30, 0.28, 0.22))
    add_haze(land, hz, 420.0, strength=1.6 if not NIGHT else 0.6, max_fac=0.9)

    # headland to the right with a scattering of white houses
    def hf_head(x, y):
        ridge = 1.0 - min(1.0, abs((x - 90) - (y - 120) * 0.55) / 70.0)
        base = ridge * 42 + fbm(x, y, 0.015) * 10 + fbm(x, y, 0.06) * 2
        edge = min(1.0, max(0.0, (x - 25) / 30.0))
        return SEA_Z - 6 + max(0.0, base) * edge
    if not headland:
        hf_head = None
    else:
        grid_terrain("headland", 20, 320, 60, 520, 90, 120, hf_head, land)
    village = mat_plaster("village", (0.82, 0.78, 0.70))
    add_haze(village, hz, 420.0, strength=1.6 if not NIGHT else 0.6, max_fac=0.85)
    rnd = random.Random(3)
    for k in range(38 if hf_head else 0):
        x = rnd.uniform(60, 140)
        y = rnd.uniform(110, 220)
        z = hf_head(x, y)
        if z < SEA_Z + 4:
            continue
        s = rnd.uniform(3, 7)
        box(f"house{k}", (x, y, z + s * 0.3), (s, s * rnd.uniform(0.7, 1.3), s * rnd.uniform(0.5, 0.9)), village, bev=0)
        if NIGHT and rnd.random() < 0.55:
            sphere(f"vlight{k}", (x - s / 2 - 0.05, y, z + s * 0.4), 0.35, M["warm_glow"], sub=1)

    # far island on the left horizon
    def hf_isle(x, y):
        d = math.hypot((x + 1500) / 900.0, (y - 2600) / 260.0)
        return SEA_Z - 5 + max(0.0, 1.0 - d) * 150 * (0.75 + 0.25 * fbm(x, y, 0.004))
    isle = mat_rock("isle", (0.32, 0.30, 0.27))
    add_haze(isle, hz, 1400.0, strength=1.8 if not NIGHT else 0.6, max_fac=0.93)
    grid_terrain("isle", -2500, -500, 2300, 2900, 80, 24, hf_isle, isle)


def build_cliff_sides():
    def hf(x, y):
        drop = max(0.0, (y - 8.0)) * 1.4 + max(0.0, abs(x) - 14) * 0.25
        return min(-1.8, -2.0 - drop + fbm(x, y, 0.15) * 2.5 + fbm(x, y, 0.6) * 0.5)
    o = grid_terrain("cliff", -60, 60, 7.6, 30.0, 120, 36, hf, M["rock"])
    return o


def build_terrace():
    D = M["deck"]
    # deck slabs around a pool cut from x -7..5, y 1.5..6.5
    box_minmax("deck_front", (-16, -14, -0.6), (14, 1.5, 0.0), D, bev=0)
    box_minmax("deck_left", (-16, 1.5, -0.6), (-7.0, 7.2, 0.0), D, bev=0)
    box_minmax("deck_right", (5.0, 1.5, -0.6), (14, 7.2, 0.0), D, bev=0)
    # coping stones around the pool (raised a touch)
    C = M["coping"]
    box_minmax("coping_front", (-7.35, 1.15, -0.02), (5.35, 1.5, 0.04), C, bev=0.015)
    box_minmax("coping_left", (-7.35, 1.5, -0.02), (-7.0, 6.6, 0.04), C, bev=0.015)
    box_minmax("coping_right", (5.0, 1.5, -0.02), (5.35, 6.6, 0.04), C, bev=0.015)
    # pool basin
    P = M["pooltile"]
    box_minmax("pool_floor", (-7.0, 1.5, -1.5), (5.0, 6.6, -1.4), P, bev=0)
    box_minmax("pool_wall_f", (-7.0, 1.45, -1.5), (5.0, 1.5, -0.02), P, bev=0)
    box_minmax("pool_wall_l", (-7.05, 1.5, -1.5), (-7.0, 6.6, -0.02), P, bev=0)
    box_minmax("pool_wall_r", (5.0, 1.5, -1.5), (5.05, 6.6, -0.02), P, bev=0)
    # vanishing edge: thin lip slightly below the water line, catch basin beyond
    box_minmax("pool_lip", (-7.05, 6.6, -1.5), (5.05, 6.75, -0.09), C, bev=0.008)
    box_minmax("catch_basin", (-7.4, 6.75, -0.9), (5.4, 7.4, -0.7), P, bev=0)
    box_minmax("catch_wall", (-7.4, 7.4, -1.6), (5.4, 7.6, -0.62), C, bev=0.01)
    # water body
    box_minmax("water", (-7.0, 1.5, -1.4), (5.0, 6.74, -0.07), M["water"], bev=0)
    # steps in the near-left corner
    for i in range(3):
        box_minmax(f"pool_step{i}", (-7.0, 1.5, -1.4), (-5.6 + i * -0.35, 1.5 + 0.4 * (3 - i), -0.35 - i * 0.35), P, bev=0.01)
    # underwater lights
    for i, x in enumerate([-5.0, -2.0, 1.0, 4.0]):
        cyl(f"uwl{i}", (x, 1.52, -0.55), 0.09, 0.02, M["warm_glow"] if NIGHT else M["brass"], rot=(math.pi / 2, 0, 0))
        if NIGHT:
            add_point(f"uwl_light{i}", (x, 1.75, -0.6), 120, (0.75, 0.95, 1.0), 0.15)


def add_point(name, loc, energy, col, radius=0.05):
    ld = bpy.data.lights.new(name, "POINT")
    ld.energy = energy
    ld.color = col
    ld.shadow_soft_size = radius
    o = bpy.data.objects.new(name, ld)
    coll.objects.link(o)
    o.location = loc
    return o


def add_area(name, loc, rot, size, energy, col, size_y=None, portal=False):
    ld = bpy.data.lights.new(name, "AREA")
    ld.shape = "RECTANGLE"
    ld.size = size
    ld.size_y = size_y or size
    ld.energy = energy
    ld.color = col
    if portal:
        try:
            ld.cycles.is_portal = True
        except Exception:
            pass
    o = bpy.data.objects.new(name, ld)
    coll.objects.link(o)
    o.location = loc
    o.rotation_euler = rot
    return o


def build_left_house():
    L = M["lime"]
    Y = 6.0  # house sits across the pool, partly over the cliff
    main = box_minmax("house_main", (-17.5, -7.0 + Y, -14.0), (-8.2, 8.0 + Y, 6.2), L, bev=0.03)
    upper = box_minmax("house_upper", (-17.5, -3.0 + Y, 6.0), (-11.0, 8.0 + Y, 9.4), L, bev=0.03)
    parapet = box_minmax("parapet", (-11.2, -3.0 + Y, 6.1), (-8.2, 8.0 + Y, 7.0), L, bev=0.02)
    # arched openings facing the pool (east face at x=-8.2)
    for i, y in enumerate([-4.6 + Y, -1.6 + Y, 1.4 + Y, 4.4 + Y]):
        c = arch_prism(f"arch_cut{i}", 1.9, 3.0, 1.4)
        c.location = (-8.2, y, 0.0)
        c.rotation_euler = (0, 0, math.pi / 2)
        cut(main, c)
        # recessed interior wall + glow
        box_minmax(f"arch_back{i}", (-9.6, y - 1.1, 0.0), (-9.4, y + 1.1, 3.2), M["shadow_int"], bev=0)
        if NIGHT:
            add_area(f"arch_light{i}", (-9.2, y, 2.4), (0, math.radians(90), 0), 1.4, 220, WARM_LIGHT)
        # thin timber door frames
        box_minmax(f"arch_sill{i}", (-8.9, y - 0.95, 0.0), (-8.2, y + 0.95, 0.06), M["coping"], bev=0.01)
    for i, y in enumerate([-1.2 + Y, 2.4 + Y, 6.0 + Y]):
        c = arch_prism(f"win_cut{i}", 1.1, 1.7, 1.2)
        c.location = (-11.0, y, 6.9)
        c.rotation_euler = (0, 0, math.pi / 2)
        cut(upper, c)
        box_minmax(f"win_back{i}", (-12.2, y - 0.7, 6.8), (-12.0, y + 0.7, 8.8), M["shadow_int"], bev=0)
        if NIGHT:
            add_area(f"win_light{i}", (-11.8, y, 7.9), (0, math.radians(90), 0), 0.8, 90, WARM_LIGHT)
    # bougainvillea: dense clusters spilling over the parapet and an arch
    rnd = random.Random(5)
    centers = [(-8.1, -2.6 + Y, 6.6, 1.0), (-8.1, -1.2 + Y, 6.1, 1.2), (-8.1, 0.2 + Y, 6.7, 0.8),
               (-8.1, 2.9 + Y, 5.2, 0.7), (-8.1, 6.4 + Y, 6.5, 0.9), (-8.6, -3.1 + Y, 4.6, 0.7)]
    k = 0
    for cxx, cy, cz, rad in centers:
        for _ in range(int(60 * rad)):
            y = cy + rnd.gauss(0, rad * 0.55)
            z = cz - abs(rnd.gauss(0, rad * 0.8)) + rad * 0.4
            x = cxx + rnd.uniform(0.0, 0.35)
            r = rnd.uniform(0.07, 0.16)
            mat = M["bougain"] if rnd.random() < 0.7 else M["olive"]
            s = sphere(f"bg{k}", (x, y, z), r, mat, sub=2, scale=(0.8, 1.2, 1.0))
            displace(s, r * 0.35, 0.06)
            k += 1
    # wall lantern sconces
    for i, y in enumerate([-3.1 + Y, -0.1 + Y, 2.9 + Y]):
        box(f"sconce{i}", (-8.12, y, 2.6), (0.16, 0.22, 0.32), M["iron"], bev=0.01)
        box(f"sconce_glass{i}", (-8.05, y, 2.6), (0.06, 0.16, 0.22), M["warm_glow"], bev=0)
        if NIGHT:
            add_point(f"sconce_l{i}", (-7.9, y, 2.6), 25, WARM_LIGHT, 0.05)


def build_pergola():
    W = M["oak"]
    x0, x1, y0, y1, h = 5.6, 12.0, -7.0, 0.6, 3.05
    for x in (x0, x1):
        for y in (y0, (y0 + y1) / 2, y1):
            box(f"post_{x}_{y}", (x, y, h / 2), (0.22, 0.22, h), W, bev=0.01)
    for x in (x0, x1):
        box(f"beam_{x}", (x, (y0 + y1) / 2, h + 0.12), (0.26, y1 - y0 + 0.8, 0.26), W, bev=0.01)
    n = 22
    for i in range(n):
        y = y0 - 0.2 + (y1 - y0 + 0.4) * i / (n - 1)
        box(f"slat{i}", ((x0 + x1) / 2, y, h + 0.33), (x1 - x0 + 0.9, 0.07, 0.16), W, bev=0.006)
    # draped linen panel over half the pergola
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=30, y_segments=20, size=1.0)
    for v in bm.verts:
        u, w = v.co.x, v.co.y
        v.co.x = (x0 + x1) / 2 + u * (x1 - x0) * 0.5
        v.co.y = -1.6 + w * 2.6
        v.co.z = h + 0.44 - (1 - (2 * w) ** 2) * 0.12 + math.sin(u * 18) * 0.015
    cloth = from_bm("canopy", bm, M["linen"], smooth=True)
    cloth.modifiers.new("solid", "SOLIDIFY").thickness = 0.01
    # string lights (night) along the beams
    if NIGHT:
        for side in (x0 + 0.3, x1 - 0.3):
            for i in range(10):
                t = i / 9
                y = y0 + (y1 - y0) * t
                z = h - 0.05 - math.sin(t * math.pi) * 0.25
                sphere(f"bulb{side}_{i}", (side, y, z), 0.035, M["warm_glow"], sub=1)
                if i % 3 == 1:
                    add_point(f"bulb_l{side}_{i}", (side, y, z - 0.05), 8, WARM_LIGHT, 0.03)


def lounger(name, x, y, rot=0.0):
    T, C = M["teak"], M["linen"]
    grp = []
    grp.append(box(name + "_frame", (0, 0, 0.24), (0.72, 2.0, 0.08), T, bev=0.012))
    for dx in (-0.31, 0.31):
        for dy in (-0.9, 0.9):
            grp.append(box(name + f"_leg{dx}{dy}", (dx, dy, 0.1), (0.06, 0.06, 0.2), T, bev=0.005))
    grp.append(box(name + "_cushion", (0, 0.2, 0.34), (0.68, 1.45, 0.12), C, bev=0.04))
    back = box(name + "_back", (0, -0.85, 0.55), (0.68, 0.7, 0.1), C, bev=0.04, rot=(math.radians(-55), 0, 0))
    grp.append(back)
    towel = cyl(name + "_towel", (0.0, 0.7, 0.46), 0.08, 0.6, M["towel"], rot=(0, math.pi / 2, 0))
    grp.append(towel)
    root = bpy.data.objects.new(name, None)
    coll.objects.link(root)
    for g in grp:
        g.parent = root
    root.location = (x, y, 0)
    root.rotation_euler = (0, 0, rot)
    return root


def parasol(name, x, y):
    cyl(name + "_pole", (x, y, 1.25), 0.03, 2.5, M["teak"])
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=False, segments=10, radius1=1.45, radius2=0.05, depth=0.42)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = from_bm(name + "_canopy", bm, M["linen_sand"], (x, y, 2.35))
    o.modifiers.new("solid", "SOLIDIFY").thickness = 0.02
    cyl(name + "_valance", (x, y, 2.1), 1.46, 0.12, M["linen_sand"], seg=10, caps=False, smooth=False)
    box(name + "_base", (x, y, 0.06), (0.45, 0.45, 0.12), M["coping"], bev=0.02)


def pot(name, x, y, r=0.38, h=0.75, plant="agave", z=0.0):
    cyl(name, (x, y, z + h / 2), r * 0.72, h, M["terracotta"], r2=r, seg=40)
    cyl(name + "_rim", (x, y, z + h - 0.03), r + 0.03, 0.07, M["terracotta"], seg=40)
    cyl(name + "_soil", (x, y, z + h - 0.05), r * 0.95, 0.02, M["bark"], seg=24)
    top = z + h - 0.04
    rnd = random.Random(hash(name) & 0xFFFF)
    if plant == "agave":
        for k in range(16):
            a = k * 2.4
            tilt = rnd.uniform(0.35, 1.0)
            ln = rnd.uniform(0.45, 0.8) * r / 0.38
            bm = bmesh.new()
            bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.07, radius2=0.005, depth=ln)
            bmesh.ops.scale(bm, vec=(1.0, 0.35, 1.0), verts=bm.verts)
            bmesh.ops.translate(bm, vec=(0, 0, ln / 2), verts=bm.verts)
            from_bm(f"{name}_leaf{k}", bm, M["agave"], (x, y, top), (tilt, 0, a), smooth=True)
    else:  # lavender / herbs mound
        for k in range(10):
            s = sphere(f"{name}_herb{k}", (x + rnd.uniform(-r, r) * 0.6, y + rnd.uniform(-r, r) * 0.6, top + 0.15),
                       rnd.uniform(0.12, 0.2), M["olive"], sub=2)
            displace(s, 0.06, 0.08)


def cypress(name, x, y, z, height=9.0, r=0.85):
    s = sphere(name, (x, y, z + height * 0.48), 1.0, M["cypress"], sub=5, scale=(r, r, height * 0.5))
    # taper top
    me = s.data
    for v in me.vertices:
        t = (v.co.z / (height * 0.5) + 1) / 2
        k = 1.0 - 0.55 * max(0.0, t - 0.4) / 0.6
        v.co.x *= k
        v.co.y *= k
    displace(s, 0.45, 0.9, depth=2)
    displace(s, 0.18, 0.12, depth=2)
    cyl(name + "_trunk", (x, y, z + 0.6), 0.1, 1.2, M["bark"])
    return s


def olive_tree(name, x, y, z, scale=1.0):
    rnd = random.Random(21)
    trunk = cyl(name + "_trunk", (x, y, z + 0.8 * scale), 0.14 * scale, 1.6 * scale, M["bark"], r2=0.08 * scale,
                rot=(0.12, -0.18, 0))
    displace(trunk, 0.05, 0.1)
    for k in range(14):
        a = rnd.uniform(0, math.tau)
        rr = rnd.uniform(0.2, 1.1) * scale
        cx = x + math.cos(a) * rr - 0.25 * scale
        cy = y + math.sin(a) * rr
        cz = z + (1.7 + rnd.uniform(0, 1.1)) * scale
        s = sphere(f"{name}_crown{k}", (cx, cy, cz), rnd.uniform(0.45, 0.7) * scale, M["olive"], sub=3,
                   scale=(1.2, 1.2, 0.75))
        displace(s, 0.3 * scale, 0.25)


def build_props_hero():
    lounger("lounger_a", -5.6, -0.15, math.radians(4))
    lounger("lounger_b", -3.9, -0.15, math.radians(-2))
    lounger("lounger_c", -0.9, -0.3, math.radians(6))
    box("side_table", (-4.75, 0.25, 0.22), (0.4, 0.4, 0.44), M["teak"], bev=0.01)
    cyl("carafe", (-4.7, 0.3, 0.58), 0.06, 0.26, M["glass"], r2=0.04)
    sphere("lemon_a", (-4.86, 0.17, 0.48), 0.04, M["lemon"], sub=2, scale=(1, 1, 0.85))
    parasol("parasol_a", -4.75, -1.3)
    pot("pot_a", 4.9, -1.2, 0.4, 0.8, "agave")
    pot("pot_b", -6.8, -1.4, 0.34, 0.7, "herbs")
    pot("pot_c", 5.2, 6.95, 0.3, 0.55, "agave")
    pot("pot_d", -7.6, 6.9, 0.32, 0.6, "herbs")
    # low lounge sofa under pergola
    box("sofa_base", (9.2, -2.2, 0.22), (3.0, 0.95, 0.44), M["lime_warm"], bev=0.05)
    box("sofa_seat", (9.2, -2.1, 0.5), (2.9, 0.85, 0.14), M["linen"], bev=0.05)
    box("sofa_back", (9.2, -2.6, 0.75), (2.9, 0.25, 0.45), M["linen"], bev=0.06)
    for i, xx in enumerate([8.4, 9.4, 10.3]):
        box(f"pillow{i}", (xx, -2.35, 0.72), (0.5, 0.18, 0.42), M["linen_sand"] if i % 2 else M["towel"], bev=0.07,
            rot=(math.radians(-12), 0, 0))
    cyl("coffee_table", (9.2, -0.7, 0.18), 0.55, 0.36, M["coping"], seg=48)
    bowl = cyl("bowl", (9.1, -0.7, 0.41), 0.16, 0.1, M["ceramic_blue"], r2=0.2, seg=36)
    for k in range(5):
        sphere(f"lemon{k}", (9.1 + math.cos(k * 1.3) * 0.08, -0.7 + math.sin(k * 1.3) * 0.08, 0.48), 0.045, M["lemon"], sub=2,
               scale=(1, 1, 0.85))
    # trees
    cypress("cyp_a", 12.9, 4.6, 0.0, 9.5, 0.75)
    cypress("cyp_b", 14.4, 2.6, -0.3, 11.0, 0.9)
    cypress("cyp_c", 11.4, 6.6, 0.0, 7.0, 0.6)
    cypress("cyp_d", -19.5, 6.0, 0.0, 12.0, 0.95)
    olive_tree("olive", -1.0, -7.0, 0.0, 1.15)
    box("olive_planter", (-1.0, -7.0, 0.2), (2.0, 2.0, 0.4), M["coping"], bev=0.02)
    # deck lanterns
    for i, (x, y) in enumerate([(-6.0, 0.6), (-0.4, 0.6), (4.4, 0.6), (5.8, 5.6), (-7.8, 5.6)]):
        box(f"lantern{i}", (x, y, 0.2), (0.22, 0.22, 0.4), M["coping"], bev=0.02)
        box(f"lantern_g{i}", (x, y, 0.22), (0.17, 0.23, 0.26), M["warm_glow"] if NIGHT else M["glass"], bev=0)
        if NIGHT:
            add_point(f"lantern_l{i}", (x, y, 0.5), 18, WARM_LIGHT, 0.05)


def build_dining():
    # long table under the pergola, set for six
    tx, ty0, ty1 = 8.8, -5.6, -1.0
    box("table_top", (tx, (ty0 + ty1) / 2, 0.75), (1.05, ty1 - ty0, 0.06), M["oak"], bev=0.01)
    for dx in (-0.42, 0.42):
        for y in (ty0 + 0.25, ty1 - 0.25):
            box(f"tleg{dx}{y}", (tx + dx, y, 0.37), (0.08, 0.08, 0.74), M["oak"], bev=0.005)
    box("runner", (tx, (ty0 + ty1) / 2, 0.785), (0.42, ty1 - ty0 - 0.2, 0.006), M["linen_sand"], bev=0)
    rnd = random.Random(4)
    seats = [ty0 + 0.8, (ty0 + ty1) / 2, ty1 - 0.8]
    for side in (-1, 1):
        for y in seats:
            cx = tx + side * 0.85
            box(f"chair_seat{side}{y}", (cx, y, 0.45), (0.44, 0.44, 0.05), M["rattan"], bev=0.01)
            for dx in (-0.19, 0.19):
                for dy in (-0.19, 0.19):
                    box(f"cleg{side}{y}{dx}{dy}", (cx + dx, y + dy, 0.22), (0.035, 0.035, 0.45), M["teak"], bev=0.004)
            bx = cx + side * 0.2
            for dy in (-0.19, 0.19):
                box(f"cbpost{side}{y}{dy}", (bx, y + dy, 0.62), (0.035, 0.035, 0.36), M["teak"], bev=0.004)
            box(f"cback_r{side}{y}", (bx, y, 0.74), (0.04, 0.42, 0.12), M["teak"], bev=0.01)
            # place setting
            px = tx + side * 0.32
            cyl(f"plate{side}{y}", (px, y, 0.79), 0.14, 0.015, M["ceramic"], seg=48)
            cyl(f"plate_s{side}{y}", (px, y, 0.805), 0.1, 0.012, M["ceramic_blue"], seg=48)
            cyl(f"glass{side}{y}", (px - side * 0.05, y + 0.2, 0.84), 0.035, 0.11, M["tumbler"], seg=24)
            box(f"napkin{side}{y}", (px, y - 0.2, 0.787), (0.1, 0.06, 0.012), M["linen"], bev=0.004)
    # centre pieces: carafes, lemons, olive branch vases, candles
    for i, y in enumerate([ty0 + 0.5, (ty0 + ty1) / 2 - 0.4, (ty0 + ty1) / 2 + 0.5, ty1 - 0.5]):
        if i % 2 == 0:
            cyl(f"vase{i}", (tx, y, 0.9), 0.07, 0.22, M["ceramic"], r2=0.045, seg=32)
            sphere(f"olives{i}", (tx + 0.12, y - 0.1, 0.8), 0.06, M["ceramic_blue"], sub=2, scale=(1.2, 1.2, 0.4))
        else:
            cyl(f"carafe_d{i}", (tx, y, 0.92), 0.075, 0.26, M["glass"], r2=0.045, seg=32)
            for k in range(3):
                sphere(f"lem_d{i}{k}", (tx + 0.13, y - 0.08 + k * 0.08, 0.83), 0.04, M["lemon"], sub=2, scale=(1, 1, 0.85))
        cyl(f"candle_h{i}", (tx - 0.12, y + 0.15, 0.82), 0.03, 0.06, M["brass"], seg=16)
        cyl(f"candle{i}", (tx - 0.12, y + 0.15, 0.9), 0.012, 0.12, M["ceramic"], seg=12)
        sphere(f"flame{i}", (tx - 0.12, y + 0.15, 0.975), 0.008, M["candle"], sub=1, scale=(1, 1, 2))
        if NIGHT:
            add_point(f"candle_l{i}", (tx - 0.12, y + 0.15, 1.0), 2.5, (1.0, 0.55, 0.25), 0.01)


def build_suite():
    """A cliff-top suite with a large arched opening onto a private terrace."""
    ox, oy, oz = 0.0, 0.0, 0.0
    L = M["lime"]
    W, Dp, H = 6.4, 6.0, 3.6
    box_minmax("s_floor", (-W / 2 - 0.3, -Dp / 2 - 0.3, -0.3), (W / 2 + 0.3, Dp / 2 + 0.3, 0.0), M["cotto"], bev=0)
    box_minmax("s_ceiling", (-W / 2 - 0.3, -Dp / 2 - 0.3, H), (W / 2 + 0.3, Dp / 2 + 0.3, H + 0.3), L, bev=0)
    box_minmax("s_wall_l", (-W / 2 - 0.3, -Dp / 2, 0), (-W / 2, Dp / 2, H), L, bev=0)
    box_minmax("s_wall_r", (W / 2, -Dp / 2, 0), (W / 2 + 0.3, Dp / 2, H), L, bev=0)
    box_minmax("s_wall_b", (-W / 2, -Dp / 2 - 0.3, 0), (W / 2, -Dp / 2, H), L, bev=0)
    front = box_minmax("s_wall_f", (-W / 2 - 0.3, Dp / 2, 0), (W / 2 + 0.3, Dp / 2 + 0.45, H), L, bev=0)
    c = arch_prism("s_arch", 3.0, 3.15, 1.2)
    c.location = (0.4, Dp / 2 + 0.22, 0.0)
    cut(front, c)
    # small side window, deep reveal
    c2 = arch_prism("s_win", 0.7, 1.2, 1.2)
    c2.location = (-2.35, Dp / 2 + 0.22, 1.1)
    cut(front, c2)
    # timber ceiling beams
    for i in range(5):
        y = -Dp / 2 + 0.6 + i * (Dp - 1.2) / 4
        box(f"s_beam{i}", (0, y, H - 0.12), (W, 0.2, 0.24), M["oak"], bev=0.01)
    # plaster bed platform + mattress + linens, headboard against left wall
    box_minmax("bed_plinth", (-W / 2, -1.6, 0.0), (-W / 2 + 2.25, 0.65, 0.32), M["lime_warm"], bev=0.04)
    box_minmax("headwall", (-W / 2, -1.7, 0.0), (-W / 2 + 0.25, 0.75, 1.25), M["lime_warm"], bev=0.04)
    box("mattress", (-W / 2 + 1.2, -0.48, 0.45), (1.9, 2.05, 0.26), M["bed"], bev=0.06)
    duvet = box("duvet", (-W / 2 + 1.42, -0.48, 0.6), (1.6, 2.2, 0.1), M["bed"], bev=0.05)
    sub = duvet.modifiers.new("sub", "SUBSURF")
    sub.levels = sub.render_levels = 2
    displace(duvet, 0.04, 0.25)
    box("throw", (-W / 2 + 1.85, -0.48, 0.65), (0.5, 2.2, 0.03), M["linen_sand"], bev=0.015)
    for i, y in enumerate([-1.05, 0.05]):
        p = box(f"pillow_s{i}", (-W / 2 + 0.55, y, 0.78), (0.26, 0.92, 0.5), M["bed"], bev=0.12,
                rot=(0, math.radians(-16), 0))
        sp = p.modifiers.new("sub", "SUBSURF")
        sp.levels = sp.render_levels = 2
    # lounge chair by the arch
    box("chair_base", (2.25, 1.5, 0.22), (0.85, 0.85, 0.44), M["linen_sand"], bev=0.06)
    box("chair_cush", (2.25, 1.5, 0.48), (0.8, 0.8, 0.12), M["linen"], bev=0.05)
    box("chair_back", (2.6, 1.5, 0.78), (0.16, 0.82, 0.62), M["linen_sand"], bev=0.07, rot=(0, math.radians(-10), 0))
    cyl("s_table", (1.35, 1.9, 0.25), 0.28, 0.5, M["coping"], seg=40)
    cyl("s_vase", (1.35, 1.9, 0.68), 0.1, 0.36, M["ceramic"], r2=0.05, seg=40)
    for k in range(5):
        tw = cyl(f"twig{k}", (1.35 + math.cos(k) * 0.08, 1.9 + math.sin(k) * 0.06, 1.05), 0.006, 0.55, M["bark"],
                 rot=(math.cos(k * 2) * 0.35, math.sin(k * 2) * 0.35, 0), seg=6)
    # woven pendant
    pend = sphere("pendant", (-1.4, -0.3, H - 0.9), 0.42, M["rattan"], sub=2, smooth=False)
    wf = pend.modifiers.new("wire", "WIREFRAME")
    wf.thickness = 0.012
    cyl("pendant_cord", (-1.4, -0.3, H - 0.25), 0.006, 0.9, M["iron"], seg=6)
    sphere("pendant_bulb", (-1.4, -0.3, H - 0.9), 0.06, M["warm_glow"] if NIGHT else M["ceramic"], sub=2)
    # rug
    box("rug", (0.2, -0.2, 0.006), (2.8, 3.6, 0.012), M["linen_sand"], bev=0.004)
    # sheer curtain on the side of the arch
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=60, y_segments=30, size=1.0)
    for v in bm.verts:
        u, w = v.co.x, v.co.y
        v.co = Vector((-1.25 + u * 0.55 + math.sin(u * 22) * 0.04, Dp / 2 - 0.12 + math.cos(u * 22) * 0.05,
                       1.62 + w * 1.6))
    from_bm("curtain", bm, M["sheer"], smooth=True)
    # terrace outside: deck, low wall, pot
    box_minmax("s_terrace", (-W / 2 - 0.3, Dp / 2 + 0.45, -0.3), (W / 2 + 3.0, Dp / 2 + 4.2, -0.02), M["deck"], bev=0)
    box_minmax("s_terrace_wall", (-W / 2 - 0.3, Dp / 2 + 3.9, -0.02), (W / 2 + 3.0, Dp / 2 + 4.2, 0.85), L, bev=0.03)
    pot("s_pot", 1.9, Dp / 2 + 3.3, 0.32, 0.62, "agave")
    # niche with ceramics on back wall
    for i in range(3):
        cyl(f"jar{i}", (-0.6 + i * 0.35, -Dp / 2 + 0.2, 1.2 + 0.08 * i), 0.08 + 0.02 * i, 0.22 + 0.06 * i,
            M["ceramic_blue"] if i == 1 else M["terracotta"], r2=0.05, seg=32)
    box("shelf", (-0.25, -Dp / 2 + 0.18, 1.08), (1.4, 0.3, 0.06), M["oak"], bev=0.01)
    # light portal on the arch to guide sky sampling
    add_area("portal", (0.4, Dp / 2 + 0.5, 1.6), (math.radians(-90), 0, 0), 3.0, 0, (1, 1, 1), size_y=3.2, portal=True)
    if NIGHT:
        add_point("pendant_l", (-1.4, -0.3, H - 0.9), 60, WARM_LIGHT, 0.1)



# ---------------------------------------------------------------- additional shots (v2)


def mat_sea_near(name="sea_near"):
    """Shallow, clearer water for close-up shots (grotto mouth, jetty)."""
    m, nt, p = new_mat(name)
    p.inputs["Base Color"].default_value = (0.01, 0.07, 0.09, 1)
    p.inputs["Roughness"].default_value = 0.06
    p.inputs["Specular IOR Level"].default_value = 0.6
    v = coords(nt, (1.0, 1.4, 1.0))
    n1 = node(nt, "ShaderNodeTexNoise", Scale=0.9, Detail=6.0, Roughness=0.6, Distortion=0.6)
    nt.links.new(v, n1.inputs["Vector"])
    n2 = node(nt, "ShaderNodeTexWave", wave_type="BANDS", Scale=1.6, Distortion=5.0, Detail=3.0)
    nt.links.new(v, n2.inputs["Vector"])
    mix = node(nt, "ShaderNodeMath", operation="ADD")
    nt.links.new(n1.outputs["Fac"], mix.inputs[0])
    nt.links.new(n2.outputs["Fac"], mix.inputs[1])
    add_bump(nt, p, mix.outputs[0], strength=0.22, distance=0.12)
    return m


def local_sea(z, mat):
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=30000)
    return from_bm("sea_local", bm, mat, (0, 0, z))


def daybed(name, x0, y0, x1, y1, h=0.42):
    box_minmax(name + "_plinth", (x0, y0, 0.0), (x1, y1, h), M["lime_warm"], bev=0.05)
    box_minmax(name + "_mat", (x0 + 0.04, y0 + 0.04, h), (x1 - 0.04, y1 - 0.04, h + 0.14), M["linen"], bev=0.05)
    rnd = random.Random(len(name))
    n = max(2, int((y1 - y0) / 0.62))
    for i in range(n):
        y = y0 + 0.35 + i * (y1 - y0 - 0.7) / max(1, n - 1)
        m = [M["linen_sand"], M["towel"], M["linen"]][i % 3]
        p = box(f"{name}_pil{i}", (x0 + 0.2, y, h + 0.38), (0.2, 0.5, 0.46), m, bev=0.09,
                rot=(rnd.uniform(-0.08, 0.08), math.radians(-14), 0))
        sp = p.modifiers.new("sub", "SUBSURF")
        sp.levels = sp.render_levels = 2


def bougain_cluster(prefix, cx, cy, cz, rad, axis="x", seed=11):
    rnd = random.Random(seed)
    for k in range(int(70 * rad)):
        a = cx + (rnd.uniform(0.0, 0.3) if axis == "x" else rnd.gauss(0, rad * 0.55))
        b = cy + (rnd.gauss(0, rad * 0.55) if axis == "x" else rnd.uniform(0.0, 0.3))
        z = cz - abs(rnd.gauss(0, rad * 0.8)) + rad * 0.4
        r = rnd.uniform(0.06, 0.14)
        mat = M["bougain"] if rnd.random() < 0.7 else M["olive"]
        s = sphere(f"{prefix}{k}", (a, b, z), r, mat, sub=2, scale=(0.9, 1.1, 1.0))
        displace(s, r * 0.35, 0.06)


def build_terrace_room():
    """Private terrace of a Terrace Room: built-in daybed, arched door, pergola shade, sea beyond."""
    L = M["lime"]
    box_minmax("t_cliff", (-40, -30, SEA_Z), (40, 3.6, -0.32), M["rock"], bev=0)
    box_minmax("t_deck", (-4.6, -4.5, -0.3), (5.0, 3.4, 0.0), M["deck"], bev=0)
    box_minmax("t_parapet", (-4.6, 3.0, 0.0), (5.0, 3.42, 0.92), L, bev=0.04)
    box_minmax("t_parapet_cap", (-4.65, 2.96, 0.92), (5.05, 3.46, 0.98), M["coping"], bev=0.015)
    wall = box_minmax("t_wall", (-5.2, -4.5, 0.0), (-4.0, 3.42, 3.5), L, bev=0.03)
    c = arch_prism("t_door", 1.5, 2.65, 1.6)
    c.location = (-4.0, -2.35, 0.0)
    c.rotation_euler = (0, 0, math.pi / 2)
    cut(wall, c)
    box_minmax("t_door_back", (-5.3, -3.2, 0.0), (-5.1, -1.5, 2.8), M["shadow_int"], bev=0)
    box_minmax("t_door_sill", (-4.7, -3.15, 0.0), (-4.0, -1.55, 0.05), M["coping"], bev=0.01)
    # sheer curtain inside the door
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=40, y_segments=24, size=1.0)
    for v in bm.verts:
        u, w = v.co.x, v.co.y
        v.co = Vector((-4.75 + math.cos(u * 20) * 0.04, -2.75 + u * 0.4 + math.sin(u * 20) * 0.03, 1.3 + w * 1.3))
    from_bm("t_curtain", bm, M["sheer"], smooth=True)
    # back wall behind the camera side keeps the bounce light warm
    box_minmax("t_backwall", (-5.2, -5.0, 0.0), (5.0, -4.5, 3.5), L, bev=0)
    daybed("t_daybed", -4.0, -0.6, -2.85, 2.6)
    # pergola: oak beams over the daybed, slats cast stripes
    W = M["oak"]
    for y in (-4.4, 2.85):
        box(f"t_post{y}", (1.9, y, 1.5), (0.18, 0.18, 3.0), W, bev=0.01)
    box("t_beam", (1.9, -0.8, 3.08), (0.22, 7.6, 0.22), W, bev=0.01)
    for i in range(16):
        y = -4.3 + i * 0.47
        box(f"t_slat{i}", (-1.1, y, 3.26), (6.4, 0.07, 0.14), W, bev=0.005)
    # side table, carafe, lemons, a book
    cyl("t_table", (-2.45, 1.95, 0.22), 0.26, 0.44, M["coping"], seg=40)
    cyl("t_carafe", (-2.5, 1.9, 0.58), 0.06, 0.28, M["glass"], r2=0.04, seg=32)
    cyl("t_tumbler", (-2.32, 2.05, 0.5), 0.035, 0.1, M["tumbler"], seg=24)
    for k in range(3):
        sphere(f"t_lemon{k}", (-2.42 + k * 0.07, 1.78, 0.48), 0.038, M["lemon"], sub=2, scale=(1, 1, 0.85))
    box("t_book", (-3.2, 0.9, 0.63), (0.24, 0.17, 0.035), M["ceramic_blue"], bev=0.004, rot=(0, 0, 0.3))
    # low armchairs facing the sea
    for i, (x, y) in enumerate([(0.6, 1.2), (2.9, 1.5)]):
        box(f"t_chair{i}", (x, y, 0.22), (0.8, 0.8, 0.44), M["linen_sand"], bev=0.07)
        box(f"t_chair_c{i}", (x, y + 0.05, 0.48), (0.74, 0.7, 0.12), M["linen"], bev=0.05)
        box(f"t_chair_b{i}", (x, y - 0.36, 0.78), (0.76, 0.16, 0.62), M["linen_sand"], bev=0.07,
            rot=(math.radians(12), 0, 0))
    cyl("t_low_table", (1.75, 1.95, 0.2), 0.42, 0.4, M["teak"], seg=40)
    cyl("t_bowl", (1.75, 1.95, 0.44), 0.14, 0.08, M["ceramic"], r2=0.18, seg=36)
    pot("t_pot_a", 4.4, 2.5, 0.36, 0.72, "agave")
    pot("t_pot_b", -3.6, -3.8, 0.3, 0.6, "herbs")
    bougain_cluster("t_bg", -4.0, 0.8, 3.4, 1.1, axis="x", seed=13)
    bougain_cluster("t_bgb", -3.9, 2.7, 3.2, 0.7, axis="x", seed=17)
    build_far_land()
    if NIGHT:
        add_area("t_door_glow", (-4.9, -2.35, 2.0), (0, math.radians(90), 0), 1.2, 160, WARM_LIGHT)


def build_plunge():
    """Lower terrace of a Cliff Suite: heated plunge pool with a vanishing edge, upper level behind."""
    L = M["lime"]
    box_minmax("p_cliff", (-40, -30, SEA_Z), (40, 3.4, -0.32), M["rock"], bev=0)
    D = M["deck"]
    X0, X1 = -1.4, 2.8  # pool extent in x
    box_minmax("p_deck_back", (-5.2, -6.0, -0.3), (7.0, 0.6, 0.0), D, bev=0)
    box_minmax("p_deck_l", (-5.2, 0.6, -0.3), (X0, 3.3, 0.0), D, bev=0)
    box_minmax("p_deck_r", (X1, 0.6, -0.3), (7.0, 3.3, 0.0), D, bev=0)
    C = M["coping"]
    box_minmax("p_cop_f", (X0 - 0.25, 0.35, -0.02), (X1 + 0.25, 0.6, 0.04), C, bev=0.012)
    box_minmax("p_cop_l", (X0 - 0.25, 0.6, -0.02), (X0, 2.9, 0.04), C, bev=0.012)
    box_minmax("p_cop_r", (X1, 0.6, -0.02), (X1 + 0.25, 2.9, 0.04), C, bev=0.012)
    P = M["pooltile"]
    box_minmax("p_floor", (X0, 0.6, -1.2), (X1, 2.95, -1.1), P, bev=0)
    box_minmax("p_wall_f", (X0, 0.55, -1.2), (X1, 0.6, -0.02), P, bev=0)
    box_minmax("p_wall_l", (X0 - 0.05, 0.6, -1.2), (X0, 2.95, -0.02), P, bev=0)
    box_minmax("p_wall_r", (X1, 0.6, -1.2), (X1 + 0.05, 2.95, -0.02), P, bev=0)
    box_minmax("p_lip", (X0 - 0.05, 2.95, -1.2), (X1 + 0.05, 3.05, -0.08), C, bev=0.006)
    box_minmax("p_catch", (X0 - 0.2, 3.05, -0.9), (X1 + 0.2, 3.4, -0.7), P, bev=0)
    box_minmax("p_water", (X0, 0.6, -1.1), (X1, 3.04, -0.06), M["water"], bev=0)
    box_minmax("p_right_wall", (6.6, 0.6, 0.0), (7.0, 3.3, 0.95), L, bev=0.03)
    # upper level of the suite on the left, with an arch facing the pool and an outside stair
    up = box_minmax("p_upper", (-9.0, -9.0, 0.0), (-2.4, 3.3, 3.6), L, bev=0.03)
    for i, y in enumerate([-3.2, 0.4]):
        c = arch_prism(f"p_arch{i}", 2.0, 2.8, 1.6)
        c.location = (-2.4, y, 0.0)
        c.rotation_euler = (0, 0, math.pi / 2)
        cut(up, c)
        box_minmax(f"p_arch_back{i}", (-3.35, y - 1.2, 0.0), (-3.15, y + 1.2, 3.0), M["shadow_int"], bev=0)
        box_minmax(f"p_arch_sill{i}", (-3.15, y - 1.0, 0.0), (-2.4, y + 1.0, 0.05), C, bev=0.01)
        if NIGHT:
            add_area(f"p_arch_l{i}", (-3.0, y, 2.2), (0, math.radians(90), 0), 1.4, 120, WARM_LIGHT)
    box_minmax("p_parapet_up", (-9.0, -9.0, 3.6), (-2.4, 3.3, 4.4), L, bev=0.03)
    for i in range(8):
        box_minmax(f"p_step{i}", (-2.4, -8.6 + i * 0.42, 0.0), (-1.2, -8.18 + i * 0.42, 0.44 + i * 0.44), L, bev=0.02)
    # two loungers and a low table between them
    lounger("p_lounger_a", 4.3, 0.9, math.radians(-4))
    lounger("p_lounger_b", 5.9, 0.8, math.radians(5))
    box("p_side", (5.1, 1.4, 0.2), (0.38, 0.38, 0.4), M["teak"], bev=0.01)
    cyl("p_glass_a", (5.05, 1.45, 0.46), 0.035, 0.11, M["tumbler"], seg=24)
    cyl("p_glass_b", (5.17, 1.33, 0.46), 0.035, 0.11, M["tumbler"], seg=24)
    pot("p_pot_a", 6.3, -1.6, 0.34, 0.7, "agave")
    pot("p_pot_b", -1.9, 2.6, 0.3, 0.6, "herbs")
    bougain_cluster("p_bg", -2.45, -1.4, 3.9, 1.0, axis="x", seed=23)
    bougain_cluster("p_bg2", -2.45, 2.2, 3.6, 0.7, axis="x", seed=29)
    box("p_lantern", (X1 + 0.5, 0.15, 0.2), (0.22, 0.22, 0.4), C, bev=0.02)
    box("p_lantern_g", (X1 + 0.5, 0.15, 0.22), (0.17, 0.23, 0.26), M["warm_glow"] if NIGHT else M["glass"], bev=0)
    for i, x in enumerate([X0 + 1.0, X1 - 1.0]):
        cyl(f"p_uwl{i}", (x, 0.62, -0.5), 0.07, 0.02, M["warm_glow"] if NIGHT else M["brass"], rot=(math.pi / 2, 0, 0))
        if NIGHT:
            add_point(f"p_uwl_l{i}", (x, 0.85, -0.6), 90, (0.75, 0.95, 1.0), 0.15)
    if NIGHT:
        add_point("p_lantern_l", (X1 + 0.5, 0.15, 0.5), 18, WARM_LIGHT, 0.05)
        for i, y in enumerate([-6.5, -4.6]):
            box(f"p_sconce{i}", (-2.32, y, 2.5), (0.16, 0.22, 0.32), M["iron"], bev=0.01)
            box(f"p_sconce_g{i}", (-2.25, y, 2.5), (0.06, 0.16, 0.22), M["warm_glow"], bev=0)
            add_point(f"p_sconce_l{i}", (-2.0, y, 2.5), 30, WARM_LIGHT, 0.05)
    build_far_land()


def build_spa():
    """Sea-cave spa: a limestone grotto at water level with a salt pool, opening onto the sea."""
    rock = mat_rock("grotto_rock", (0.50, 0.44, 0.36))
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=96, v_segments=48, radius=1.0)
    bmesh.ops.scale(bm, vec=(8.5, 10.0, 5.2), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(0, 0, 0.4), verts=bm.verts)
    # carve the sea-facing mouth and drop everything below the floor line
    kill = []
    for f in bm.faces:
        c = f.calc_center_median()
        mouth = c.y > 4.0 and abs(c.x) < 3.4 + max(0.0, (2.6 - c.z)) * 0.5 and c.z < 3.4
        if mouth or c.z < -1.6:
            kill.append(f)
    bmesh.ops.delete(bm, geom=kill, context="FACES")
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    cave = from_bm("grotto", bm, rock, smooth=True)
    s = cave.modifiers.new("solid", "SOLIDIFY")
    s.thickness = 0.6
    sub = cave.modifiers.new("sub", "SUBSURF")
    sub.levels = sub.render_levels = 1
    displace(cave, 0.9, 1.6, depth=2)
    displace(cave, 0.25, 0.35, depth=2)
    # stone floor and terrace around the salt pool
    floor = M["deck"]
    box_minmax("g_floor_back", (-8, -10, -1.0), (8, -2.6, 0.0), floor, bev=0)
    box_minmax("g_floor_l", (-8, -2.6, -1.0), (-2.4, 5.5, 0.0), floor, bev=0)
    box_minmax("g_floor_r", (2.2, -2.6, -1.0), (8, 5.5, 0.0), floor, bev=0)
    C = M["coping"]
    box_minmax("g_cop_b", (-2.6, -2.8, -0.02), (2.4, -2.6, 0.05), C, bev=0.012)
    box_minmax("g_cop_l", (-2.6, -2.6, -0.02), (-2.4, 3.6, 0.05), C, bev=0.012)
    box_minmax("g_cop_r", (2.2, -2.6, -0.02), (2.4, 3.6, 0.05), C, bev=0.012)
    box_minmax("g_cop_f", (-2.6, 3.4, -0.02), (2.4, 3.6, 0.05), C, bev=0.012)
    P = M["pooltile"]
    box_minmax("g_pool_floor", (-2.4, -2.6, -1.3), (2.2, 3.4, -1.2), P, bev=0)
    box_minmax("g_water", (-2.4, -2.6, -1.2), (2.2, 3.4, -0.08), M["water"], bev=0)
    for i in range(3):
        box_minmax(f"g_step{i}", (-2.4, -2.6, -1.2), (2.2, -2.2 + 0.0 + i * -0.13 + 0.35 - i * 0.12, -0.35 - i * 0.3), P, bev=0.01)
    # rough rock shelf at the mouth, down to the sea
    def hf(x, y):
        return -0.15 - max(0.0, y - 5.0) * 0.55 + fbm(x, y, 0.5) * 0.35
    grid_terrain("g_shelf", -8, 8, 5.0, 9.5, 48, 18, hf, rock)
    local_sea(SEA_Z, mat_sea_near())
    # benches with folded towels, lanterns and candles
    for i, (x, y) in enumerate([(-5.2, -1.0), (-5.2, 1.6)]):
        box(f"g_bench{i}", (x, y, 0.23), (0.7, 2.0, 0.46), M["lime_warm"], bev=0.04)
        box(f"g_cush{i}", (x, y, 0.5), (0.64, 1.9, 0.08), M["linen"], bev=0.03)
    for k in range(4):
        box(f"g_towel{k}", (-5.25, 2.25, 0.58 + k * 0.07), (0.42, 0.32, 0.07), M["linen"] if k % 2 else M["linen_sand"], bev=0.03)
    box("g_teak_bench", (4.9, -0.6, 0.23), (0.55, 2.6, 0.06), M["teak"], bev=0.01)
    for dy in (-1.1, 1.1):
        box(f"g_tb_leg{dy}", (4.9, -0.6 + dy, 0.1), (0.5, 0.08, 0.2), M["teak"], bev=0.005)
    cyl("g_bowl", (4.9, -1.4, 0.32), 0.16, 0.08, M["ceramic"], r2=0.2, seg=36)
    for k in range(5):
        sphere(f"g_salt{k}", (4.9 + math.cos(k) * 0.07, -1.4 + math.sin(k) * 0.07, 0.37), 0.04, M["ceramic"], sub=1)
    rnd = random.Random(31)
    for i, (x, y) in enumerate([(-2.9, -3.2), (2.7, -3.2), (-2.9, 3.9), (2.7, 3.9), (-0.1, -3.3), (-6.8, -3.5), (6.2, -3.0)]):
        h = rnd.uniform(0.1, 0.22)
        cyl(f"g_candle{i}", (x, y, h / 2), 0.04, h, M["ceramic"], seg=16)
        sphere(f"g_flame{i}", (x, y, h + 0.025), 0.012, M["candle"], sub=1, scale=(1, 1, 2))
        add_point(f"g_candle_l{i}", (x, y, h + 0.06), 6.0 if not NIGHT else 9.0, (1.0, 0.55, 0.25), 0.02)
    # warm cove lights grazing the back wall
    for i, x in enumerate([-4.5, 0.0, 4.5]):
        add_point(f"g_cove{i}", (x, -7.0, 0.4), 90, WARM_LIGHT, 0.4)
    pot("g_pot", -6.0, 3.8, 0.36, 0.7, "agave")
    build_far_land(headland=False)


def boat_hull(name, L=6.4, B=2.0, D=0.8, loc=(0, 0, 0), rot=0.0):
    """A small double-ended wooden boat (gozzo-style), lofted from elliptic sections."""
    bm = bmesh.new()
    rings = []
    n_len, n_sec = 40, 14
    for i in range(n_len + 1):
        t = i / n_len
        y = (t - 0.5) * L
        half = (B / 2) * max(0.0, math.sin(math.pi * t)) ** 0.55
        sheer = D + 0.22 * (2 * t - 1) ** 2  # ends rise
        ring = []
        for j in range(n_sec + 1):
            a = math.pi * j / n_sec  # 0..pi, port to starboard via keel
            x = -half * math.cos(a)
            z = sheer - sheer * math.sin(a) * (0.35 + 0.65 * math.sin(math.pi * t) ** 0.4)
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)
    for i in range(n_len):
        for j in range(n_sec):
            try:
                bm.faces.new((rings[i][j], rings[i][j + 1], rings[i + 1][j + 1], rings[i + 1][j]))
            except ValueError:
                pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    hull = from_bm(name, bm, M["hull"], loc, (0, 0, rot), smooth=True)
    hull.modifiers.new("solid", "SOLIDIFY").thickness = 0.04
    # gunwale rail, thwarts and a stripe
    bm2 = bmesh.new()
    prev = None
    for i in range(n_len + 1):
        t = i / n_len
        half = (B / 2) * max(0.0, math.sin(math.pi * t)) ** 0.55
        z = D + 0.22 * (2 * t - 1) ** 2
        y = (t - 0.5) * L
        cur = (bm2.verts.new((-half - 0.02, y, z + 0.01)), bm2.verts.new((half + 0.02, y, z + 0.01)),
               bm2.verts.new((-half - 0.02, y, z - 0.09)), bm2.verts.new((half + 0.02, y, z - 0.09)))
        if prev:
            for a, b in ((0, 2), (1, 3)):
                bm2.faces.new((prev[a], cur[a], cur[b], prev[b]))
        prev = cur
    from_bm(name + "_rail", bm2, M["teak"], loc, (0, 0, rot))
    o = bpy.data.objects.new(name + "_grp", None)
    coll.objects.link(o)
    o.location = loc
    o.rotation_euler = (0, 0, rot)
    for k, ty in enumerate([-1.6, 0.0, 1.4]):
        half = (B / 2) * max(0.0, math.sin(math.pi * (ty / L + 0.5))) ** 0.55
        th = box(f"{name}_thwart{k}", (0, ty, D - 0.18), (half * 2 - 0.12, 0.26, 0.05), M["teak"], bev=0.01)
        th.parent = o
    cush = box(f"{name}_cushion", (0, 0.0, D - 0.12), (1.2, 0.5, 0.08), M["towel"], bev=0.03)
    cush.parent = o
    stripe = box(f"{name}_floor", (0, 0, 0.22), (B * 0.55, L * 0.6, 0.03), M["teak"], bev=0.005)
    stripe.parent = o
    return hull


def build_jetty():
    """The private jetty below the cliff: stone quay, swimming ladder and a wooden boat."""
    rock = mat_rock("jetty_rock", (0.58, 0.47, 0.35))
    M["hull"] = mat_simple("hull_paint", (0.80, 0.78, 0.72), rough=0.35, coat=0.4)

    def cliff(x, y):
        # a steep cliff to the west (negative x) and behind the camera
        d = -x - 7.0
        base = 0.0 if d < 0 else min(38.0, d * 3.2)
        return SEA_Z - 1.5 + base + fbm(x, y, 0.12) * 4.0 * min(1.0, max(0.0, d / 4)) + fbm(x, y, 0.8) * 0.5
    jc = grid_terrain("j_cliff", -60, -5, -40, 90, 110, 200, cliff, rock)
    sub = jc.modifiers.new("sub", "SUBSURF")
    sub.levels = sub.render_levels = 1
    displace(jc, 1.4, 2.5, depth=2)
    displace(jc, 0.35, 0.5, depth=2)
    boulders = random.Random(9)
    for k in range(22):
        x = boulders.uniform(-8.5, -5.5)
        y = boulders.uniform(-6, 40)
        r = boulders.uniform(0.4, 1.4)
        s = sphere(f"j_boulder{k}", (x, y, SEA_Z + r * 0.2), r, rock, sub=2, scale=(1.2, 1.0, 0.7))
        displace(s, r * 0.3, 0.4)
    # quay: limestone blocks with coping
    q = M["coping"]
    box_minmax("j_quay", (-6.0, -12.0, -2.0), (-2.6, 9.0, 0.55), M["lime_warm"], bev=0.04)
    box_minmax("j_quay_top", (-6.05, -12.0, 0.55), (-2.55, 9.05, 0.66), q, bev=0.02)
    box_minmax("j_quay_end", (-6.1, 9.0, -2.0), (-2.5, 9.4, 0.66), q, bev=0.03)
    for i, y in enumerate([-6.0, 0.5, 7.2]):
        cyl(f"j_bollard{i}", (-2.95, y, 0.86), 0.13, 0.4, M["iron"], seg=24)
        sphere(f"j_bollard_top{i}", (-2.95, y, 1.06), 0.15, M["iron"], sub=2, scale=(1, 1, 0.6))
    # swimming ladder
    for dx in (-0.25, 0.25):
        cyl(f"j_lad{dx}", (-2.5, 3.6 + dx, 0.0), 0.025, 1.6, M["brass"], seg=12)
    for k in range(4):
        cyl(f"j_rung{k}", (-2.48, 3.6, -0.6 + k * 0.32), 0.018, 0.5, M["brass"], seg=12, rot=(math.pi / 2, 0, 0))
    # boat moored alongside, rope to the bollard
    boat_hull("j_boat", loc=(-1.35, 1.2, SEA_Z - 0.32), rot=math.radians(3))
    cyl("j_rope", (-2.2, 0.6, 0.55), 0.015, 1.4, M["linen_sand"], seg=8, rot=(0.3, math.radians(78), 0.2))
    # towels, a basket and a parasol on the quay
    box("j_towels", (-4.9, -2.4, 0.72), (0.5, 0.36, 0.12), M["towel"], bev=0.04)
    cyl("j_basket", (-4.6, -3.2, 0.82), 0.22, 0.32, M["rattan"], r2=0.26, seg=32)
    for k in range(3):
        sphere(f"j_lemon{k}", (-4.6 + k * 0.08, -3.2, 1.0), 0.04, M["lemon"], sub=2)
    # (no parasol: from the quay camera its canopy read as a floating slab)
    local_sea(SEA_Z, mat_sea_near())
    build_far_land(headland=False)


# ---------------------------------------------------------------- world, lights, camera


def sun_dir(elev_deg, az_deg):
    e, a = math.radians(elev_deg), math.radians(az_deg)
    return Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)))


def setup_world(elev, az, strength=1.0):
    w = bpy.data.worlds.new("sky")
    scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = [n for n in nt.nodes if n.type == "BACKGROUND"][0]
    sky = nt.nodes.new("ShaderNodeTexSky")
    sky.sky_type = "MULTIPLE_SCATTERING"
    sky.sun_disc = False
    sky.sun_elevation = math.radians(elev)
    sky.sun_rotation = math.radians(az)
    sky.altitude = 40.0
    sky.air_density = 1.0
    sky.aerosol_density = 0.7
    sky.ozone_density = 1.0
    nt.links.new(sky.outputs[0], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = strength
    return sky


def add_sun(elev, az, strength, col=(1, 1, 1), angle=0.6):
    ld = bpy.data.lights.new("sun", "SUN")
    ld.energy = strength
    ld.color = col
    ld.angle = math.radians(angle)
    o = bpy.data.objects.new("sun", ld)
    coll.objects.link(o)
    d = sun_dir(elev, az)
    o.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    return o


def add_camera(loc, target, lens=32, fstop=5.6, focus=None):
    cd = bpy.data.cameras.new("cam")
    cd.lens = lens
    cd.sensor_width = 36
    cd.clip_end = 40000
    o = bpy.data.objects.new("cam", cd)
    coll.objects.link(o)
    o.location = loc
    d = Vector(target) - Vector(loc)
    o.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    if fstop:
        cd.dof.use_dof = True
        cd.dof.aperture_fstop = fstop
        cd.dof.focus_distance = focus or d.length
    scene.camera = o
    return o


def render_settings():
    r = scene.render
    r.engine = "CYCLES"
    c = scene.cycles
    c.device = "CPU"
    c.samples = args.samples
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.015
    c.use_denoising = True
    c.denoiser = "OPENIMAGEDENOISE"
    c.max_bounces = 8
    c.diffuse_bounces = 3
    c.glossy_bounces = 3
    c.transmission_bounces = 8
    c.volume_bounces = 0
    c.transparent_max_bounces = 8
    c.caustics_reflective = False
    c.caustics_refractive = False
    c.blur_glossy = 1.0
    c.sample_clamp_indirect = 8.0
    r.threads_mode = "FIXED"
    r.threads = args.threads
    r.resolution_x = args.width
    r.resolution_y = int(round(args.width / args.aspect))
    r.resolution_percentage = 100
    r.film_transparent = False
    r.image_settings.file_format = "PNG"
    r.image_settings.color_depth = "8"
    r.image_settings.compression = 30
    r.filepath = args.out
    vs = scene.view_settings
    vs.view_transform = "AgX"
    vs.look = "AgX - Punchy"


# ---------------------------------------------------------------- shots

build_materials()
render_settings()
if args.shot not in ("spa", "jetty"):
    build_sea()

if args.shot in ("hero", "dining"):
    build_far_land()
    build_cliff_sides()
    build_terrace()
    build_left_house()
    build_pergola()
    build_props_hero()
    if args.shot == "dining":
        build_dining()
        # drop the lounge sofa props that would sit under the table
        for n in [o.name for o in bpy.data.objects if o.name.startswith(("sofa", "pillow", "coffee_table", "bowl", "lemon"))
                  and not o.name.startswith("lemon_a")]:
            bpy.data.objects.remove(bpy.data.objects[n], do_unlink=True)
    if NIGHT:
        setup_world(-4.5, 245, 2.2)
        add_sun(8, 30, 0.08, (0.55, 0.65, 1.0), angle=1.0)  # faint moon fill
        scene.view_settings.exposure = 1.4
    else:
        setup_world(21.0, 32, 0.32)
        add_sun(21.0, 32, 9.0, (1.0, 0.8, 0.6), angle=0.8)
        scene.view_settings.exposure = -1.15
    if args.shot == "hero":
        add_camera((4.6, -5.6, 2.3), (-3.2, 10.0, -0.45), lens=26, fstop=8, focus=9.0)
    else:
        add_camera((10.5, -7.0, 1.38), (7.5, 3.0, 0.5), lens=30, fstop=4, focus=4.0)
elif args.shot == "terrace":
    build_terrace_room()
    if NIGHT:
        setup_world(-4.5, 245, 2.2)
        scene.view_settings.exposure = 1.3
    else:
        setup_world(34.0, 42, 0.32)
        add_sun(34.0, 42, 8.5, (1.0, 0.84, 0.66), angle=0.8)
        scene.view_settings.exposure = -1.0
    add_camera((3.6, -3.9, 1.5), (-1.6, 2.8, 0.75), lens=24, fstop=8, focus=5.0)
elif args.shot == "plunge":
    build_plunge()
    if NIGHT:
        setup_world(-4.5, 245, 2.2)
        scene.view_settings.exposure = 1.3
    else:
        setup_world(7.5, 330, 0.45)
        add_sun(7.5, 330, 7.0, (1.0, 0.66, 0.40), angle=0.9)
        scene.view_settings.exposure = -0.75
    add_camera((3.3, -5.4, 2.15), (-0.6, 6.0, -0.45), lens=24, fstop=8, focus=7.0)
elif args.shot == "villa":
    # Villa Calvessa: the same cliff-terrace vocabulary seen from the pool edge at blue hour
    build_plunge()
    setup_world(-4.5, 245, 2.2)
    add_sun(8, 30, 0.08, (0.55, 0.65, 1.0), angle=1.0)
    scene.view_settings.exposure = 1.35
    add_camera((4.6, 2.2, 1.25), (-4.0, -3.6, 1.5), lens=24, fstop=5.6, focus=6.5)
elif args.shot == "spa":
    build_spa()
    setup_world(11.0, 8, 0.4)
    add_sun(11.0, 8, 6.0, (1.0, 0.80, 0.60), angle=0.8)
    add_area("g_portal", (0.0, 7.0, 1.4), (math.radians(-90), 0, 0), 7.0, 0, (1, 1, 1), size_y=4.0, portal=True)
    scene.view_settings.exposure = 0.35
    add_camera((-1.2, -8.2, 1.45), (0.4, 8.0, 0.2), lens=20, fstop=0)
elif args.shot == "jetty":
    build_jetty()
    setup_world(14.0, 75, 0.42)
    add_sun(14.0, 75, 7.0, (1.0, 0.74, 0.50), angle=0.9)
    scene.view_settings.exposure = -0.9
    add_camera((-3.5, -7.8, 1.75), (0.2, 8.0, -0.3), lens=26, fstop=8, focus=9.0)
elif args.shot == "suite":
    build_suite()

    build_far_land()
    box_minmax("s_cliff", (-12, 4, SEA_Z), (12, 12, -0.3), M["rock"], bev=0)
    if NIGHT:
        setup_world(-4.5, 200, 2.0)
        scene.view_settings.exposure = 1.0
    else:
        setup_world(24.0, 338, 0.5)
        add_sun(24.0, 338, 8.0, (1.0, 0.84, 0.66), angle=0.7)
        scene.view_settings.exposure = -0.2
    add_camera((2.85, -2.75, 1.5), (-0.5, 3.4, 1.15), lens=21, fstop=0)

log("scene built:", len(bpy.data.objects), "objects")
if args.blend:
    bpy.ops.wm.save_as_mainfile(filepath=args.blend)
bpy.ops.render.render(write_still=True)
log("rendered ->", args.out, f"{scene.render.resolution_x}x{scene.render.resolution_y}", "samples", args.samples)
