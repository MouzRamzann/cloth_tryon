"""
Make realistic garments by draping cloth on the app's MakeHuman body in Blender.

  blender --background --python tools/garments/drape.py -- <garment id> [--render out.png]

Each garment starts as a loose cut around the body (fabric falls straight from the widest point
above, the way a real pattern is cut), then Blender's cloth simulation lets it settle on the
body under gravity, which gives the hang and folds of real fabric. Details that aren't cloth
(rib collars, hems, waistbands, stitching) are added on top.

This is a design tool: run it, look at the render, adjust the garment spec.
"""
import math
import os
import sys

import bpy
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "makehuman"))
import export_bodies as eb  # noqa: E402

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
GARMENT = argv[0] if argv else "tee"
RENDER = argv[argv.index("--render") + 1] if "--render" in argv else None
OUT_DIR = argv[argv.index("--out") + 1] if "--out" in argv else None
FIT = argv[argv.index("--fit") + 1] if "--fit" in argv else "regular"
HUMAN_GLB = os.path.join(HERE, "..", "..", "assets", "models", "human.glb")

P = eb.PART_IDS
THREAD = (0.78, 0.55, 0.22)   # contrast topstitch thread
FABRIC = (-1.0, -1.0, -1.0)   # drawn in the garment's own fabric colour


# ---------------------------------------------------------------------------
# Body
# ---------------------------------------------------------------------------

LM = {}  # landmarks (world space, z up, -y front)


def static_body():
    """The person basis body, posed, as a plain mesh, plus per-vertex part and t."""
    objs = eb.make_human(eb.BASIS, with_parts=False)
    body = objs["body"]
    parts, ts = eb.part_attributes(body, eb.LAST_RIG)
    rig = eb.LAST_RIG
    W = rig.matrix_world
    for name, bone in (("hip_l", "upperleg01.L"), ("hip_r", "upperleg01.R"), ("knee_l", "lowerleg01.L"),
                       ("ankle_l", "foot.L"), ("neck", "neck01"), ("head", "head"), ("shoulder_l", "upperarm01.L"),
                       ("elbow_l", "lowerarm01.L"), ("spine", "spine01")):
        LM[name] = (W @ rig.pose.bones[bone].head).copy()
    dg = bpy.context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(body.evaluated_get(dg))
    mesh.transform(body.matrix_world)
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    o = bpy.data.objects.new("body", mesh)
    bpy.context.scene.collection.objects.link(o)
    BODY["obj"] = o
    BODY["parts"] = [int(p) for p in parts]
    # The neck bone sits toward the back of the neck; necklines centre on the neck itself.
    base = [mesh.vertices[i].co for i, p in enumerate(parts) if int(p) == P["neck"] and ts[i] < 0.2]
    c = sum(base, Vector()) / len(base)
    LM["neck_bone"] = LM["neck"].copy()
    LM["neck"] = Vector((0.0, c.y, LM["neck"].z))
    print("neck centre moved by", round(c.y - LM["neck_bone"].y, 3), "m")
    return o, [int(p) for p in parts], ts


# ---------------------------------------------------------------------------
# Start shape: a loose cut of the body region the garment covers
# ---------------------------------------------------------------------------

def region_mesh(body, keep):
    """Copy of the body faces whose vertices all pass keep(i). Returns (object, source indices)."""
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bm.verts.ensure_lookup_table()
    src = bm.verts.layers.int.new("src")
    for v in bm.verts:
        v[src] = v.index
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not all(keep(v.index) for v in f.verts)], context="FACES")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    mesh = bpy.data.meshes.new("garment")
    bm.to_mesh(mesh)
    bm.free()
    o = bpy.data.objects.new("garment", mesh)
    bpy.context.scene.collection.objects.link(o)
    s = mesh.attributes["src"].data
    return o, [d.value for d in s]


def boundary_loops(bm):
    """Boundary edge loops as lists of verts."""
    edges = {e for e in bm.edges if e.is_boundary}
    loops = []
    while edges:
        e = edges.pop()
        loop = [e.verts[0], e.verts[1]]
        while True:
            last = loop[-1]
            nxt = next((x for x in last.link_edges if x in edges), None)
            if nxt is None:
                break
            edges.discard(nxt)
            v = nxt.other_vert(last)
            if v is loop[0]:
                break
            loop.append(v)
        loops.append(loop)
    return loops


def smooth_boundaries(obj, iterations=15, k=0.5):
    """Relax open edges along themselves so hems and necklines are smooth curves, not mesh steps."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    for loop in boundary_loops(bm):
        n = len(loop)
        if n < 4:
            continue
        per = lambda: sum((loop[i].co - loop[i - 1].co).length for i in range(n))
        p0 = per()
        for _ in range(iterations):
            co = [v.co.copy() for v in loop]
            for i, v in enumerate(loop):
                v.co = co[i].lerp((co[i - 1] + co[(i + 1) % n]) / 2, k)
        # Smoothing shrinks a loop; scale it back so the opening keeps its size.
        c = sum((v.co for v in loop), Vector()) / n
        sc = p0 / max(per(), 1e-9)
        for v in loop:
            v.co = c + (v.co - c) * sc
    bm.to_mesh(obj.data)
    bm.free()


def loosen_torso(obj, src, parts, ts, body_co, ease, drape_from):
    """Push torso vertices out so fabric falls straight from the widest point above (chest,
    shoulder blades, bust), the way a straight-cut top hangs. `drape_from` is the torso t it hangs from."""
    torso = [i for i, p in enumerate(parts) if p == P["torso"]]
    cy = sum(body_co[i].y for i in torso) / len(torso)
    cx = 0.0
    nb = 72
    zs = [body_co[i].z for i in torso]
    z0, z1 = min(zs), max(zs)
    nz = 80
    rmax = [[0.0] * nz for _ in range(nb)]
    def bins(co):
        a = math.atan2(co.y - cy, co.x - cx)
        b = int((a + math.pi) / (2 * math.pi) * nb) % nb
        zb = min(nz - 1, max(0, int((co.z - z0) / (z1 - z0) * (nz - 1))))
        return b, zb, math.hypot(co.x - cx, co.y - cy)
    for i in torso:
        if ts[i] > drape_from + 0.25:
            continue
        b, zb, r = bins(body_co[i])
        rmax[b][zb] = max(rmax[b][zb], r)
    # Running max downward from the hang point, smoothed around the body.
    hang = [[0.0] * nz for _ in range(nb)]
    for b in range(nb):
        m = 0.0
        for zb in range(nz - 1, -1, -1):
            m = max(m, rmax[b][zb])
            hang[b][zb] = m
    for _ in range(3):
        hang = [[(hang[(b - 1) % nb][z] + 2 * hang[b][z] + hang[(b + 1) % nb][z]) / 4 for z in range(nz)] for b in range(nb)]
    for vi, si in enumerate(src):
        if parts[si] != P["torso"] or ts[si] > drape_from:
            continue
        v = obj.data.vertices[vi]
        b, zb, r = bins(v.co)
        want = hang[b][zb] + ease
        if want > r:
            k = (want / max(r, 1e-6))
            v.co.x = cx + (v.co.x - cx) * k
            v.co.y = cy + (v.co.y - cy) * k


def loosen_sleeves(obj, src, parts, ts, body_co, ease):
    """Sleeves are tubes: as wide as the arm at the armhole all the way down."""
    for side in (1, -1):
        arm = [i for i, p in enumerate(parts) if p in (P["upperarm"], P["lowerarm"]) and body_co[i].x * side > 0]
        if not arm:
            continue
        bins = {}
        for i in arm:
            bins.setdefault(round(ts[i] * 20), []).append(i)
        axis = {b: sum((body_co[i] for i in idx), Vector()) / len(idx) for b, idx in bins.items()}
        rad = {b: max((body_co[i] - axis[b]).length for i in idx) for b, idx in bins.items()}
        keys = sorted(axis)
        run, m = {}, 0.0
        for b in keys:
            m = max(m, rad[b] if b > 3 else 0.0)  # widest below the shoulder cap
            run[b] = m
        for vi, si in enumerate(src):
            if si not in bins.get(round(ts[si] * 20), []) or parts[si] not in (P["upperarm"], P["lowerarm"]):
                continue
            b = round(ts[si] * 20)
            v = obj.data.vertices[vi]
            d = v.co - axis[b]
            r = d.length
            # Ease fades in from the armpit, so the sleeve doesn't start inside the body side.
            if b <= 20:
                want = min(max(run[b], r) + ease * min(1.0, b / 6), r + 0.035)
            else:
                # Forearm: taper from the elbow's width toward the wrist.
                elbow = run.get(20, r)
                want = min(max(r + ease * 0.7, elbow * (1 - 0.4 * (b - 20) / 20)), r + 0.03)
            if r > 1e-6:
                v.co = axis[b] + d * (want / r)


# ---------------------------------------------------------------------------
# Cloth simulation
# ---------------------------------------------------------------------------

FABRICS = {
    "fleece": dict(mass=0.32, tension=14, compression=14, shear=8, bending=1.2),
    "shirting": dict(mass=0.14, tension=30, compression=30, shear=18, bending=0.8),
    "nylon": dict(mass=0.22, tension=35, compression=20, shear=12, bending=0.5),
    # mass kg/m², stiffness: tension, compression, shear, bending
    "jersey": dict(mass=0.18, tension=15, compression=15, shear=8, bending=0.6),
    "denim": dict(mass=0.45, tension=40, compression=40, shear=30, bending=6.0),
    "twill": dict(mass=0.3, tension=25, compression=25, shear=15, bending=2.0),
}


def smooth_collider(body):
    """A smoothed copy of the body for the cloth to rest on: fabric bridges small dips and bumps
    (navel, nipples, collarbones) instead of catching on them."""
    c = bpy.data.objects.new("collider", body.data.copy())
    bpy.context.scene.collection.objects.link(c)
    m = c.modifiers.new("smooth", "SMOOTH")
    m.factor = 0.8
    m.iterations = 8
    bpy.context.view_layer.objects.active = c
    bpy.ops.object.modifier_apply(modifier=m.name)
    c.hide_render = True
    return c


def edge_lengths(obj):
    me = obj.data
    return [(me.vertices[e.vertices[0]].co - me.vertices[e.vertices[1]].co).length for e in me.edges]


def despike(obj, rest, stretch=2.2):
    """Rebuild vertices the solver flung out: any vertex with an edge stretched past `stretch` x
    its cut length is replaced, inward from the good fabric, by the average of its neighbours."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.edges.ensure_lookup_table()
    bad = set()
    for e in bm.edges:
        if e.calc_length() > stretch * max(rest[e.index], 1e-4):
            bad.update(v.index for v in e.verts)
    bm.verts.ensure_lookup_table()
    print("despike: fixing", len(bad), "vertices")
    pending = set(bad)
    while pending:
        done = []
        for i in pending:
            v = bm.verts[i]
            good = [e.other_vert(v) for e in v.link_edges if e.other_vert(v).index not in pending]
            if good:
                v.co = sum((o.co for o in good), Vector()) / len(good)
                done.append(i)
        if not done:
            break
        pending.difference_update(done)
    bm.to_mesh(obj.data)
    bm.free()


BODY = {}
TRIMS = {}


def trims():
    """The garment's shared trim builder (stitching, edges, hardware)."""
    if "t" not in TRIMS:
        TRIMS["t"] = Trims()
    return TRIMS["t"]


def trims_object():
    """Turn collected trims into the 'trim' object (once)."""
    if "t" in TRIMS and "obj" not in TRIMS:
        TRIMS["obj"] = TRIMS.pop("t").to_object()
    return TRIMS.get("obj")


def push_out(obj, gap=0.004):
    """Move any fabric that ended up inside (or touching) the real body to `gap` outside it."""
    body = BODY["obj"]
    tree = BODY.get("tree")
    if tree is None:
        bm = bmesh.new()
        bm.from_mesh(body.data)
        tree = BODY["tree"] = BVHTree.FromBMesh(bm)
        bm.free()
    moved = 0
    for v in obj.data.vertices:
        loc, n, _f, _d = tree.find_nearest(v.co)
        if loc is None:
            continue
        off = (v.co - loc).dot(n)
        if off < gap:
            v.co = v.co + n * (gap - off)
            moved += 1
    print("push_out:", moved, "vertices")


def smooth_subdivide(obj):
    """Catmull-Clark once after draping: smooth curved fabric without destabilising the sim."""
    bpy.context.view_layer.objects.active = obj
    m = obj.modifiers.new("sub", "SUBSURF")
    m.levels = 1
    m.boundary_smooth = "PRESERVE_CORNERS"
    bpy.ops.object.modifier_apply(modifier=m.name)


def simulate(obj, body, fabric, frames=60, pin=None, shrink=None, colliders=(), smooth_body=True):
    """Cloth-simulate `obj` on the body. `pin`: vertex indices held in place. `shrink`: {vertex:
    0..1} gathered in by up to 18 % (rib hems and cuffs). `colliders`: other garments it rests on."""
    rest = edge_lengths(obj)
    body = smooth_collider(body) if smooth_body else body
    extra = []
    for c in colliders:
        m = c.modifiers.new("collision", "COLLISION")
        c.collision.thickness_outer = 0.004
        c.collision.cloth_friction = 3.0
        extra.append((c, m))
    bpy.context.view_layer.objects.active = body
    col = body.modifiers.new("collision", "COLLISION")
    body.collision.thickness_outer = 0.006
    body.collision.thickness_inner = 0.01
    body.collision.cloth_friction = 2.5
    bpy.context.view_layer.objects.active = obj
    cloth = obj.modifiers.new("cloth", "CLOTH")
    s = cloth.settings
    f = FABRICS[fabric]
    s.quality = 12
    s.mass = f["mass"]
    s.tension_stiffness = f["tension"]
    s.compression_stiffness = f["compression"]
    s.shear_stiffness = f["shear"]
    s.bending_stiffness = f["bending"]
    s.air_damping = 2.0
    if shrink:
        sg = obj.vertex_groups.new(name="shrink")
        for i, w in shrink.items():
            sg.add([i], w, "REPLACE")
        s.vertex_group_shrink = "shrink"
        # Blender applies shrink_max to unweighted cloth and shrink_min to fully weighted cloth.
        s.shrink_min = 0.18
        s.shrink_max = 0.0
    if pin:
        g = obj.vertex_groups.new(name="pin")
        g.add(pin, 1.0, "REPLACE")
        s.vertex_group_mass = "pin"
    cs = cloth.collision_settings
    cs.distance_min = 0.004
    cs.collision_quality = 4
    cs.use_self_collision = False
    cs.self_distance_min = 0.003
    scene = bpy.context.scene
    scene.frame_start = 1
    scene.frame_end = frames
    cloth.point_cache.frame_end = frames
    for fr in range(1, frames + 1):
        scene.frame_set(fr)
    bpy.ops.object.modifier_apply(modifier=cloth.name)
    if smooth_body:
        bpy.data.objects.remove(body, do_unlink=True)
    else:
        body.modifiers.remove(col)
    for c, m in extra:
        c.modifiers.remove(m)
    despike(obj, rest)
    push_out(obj)
    # Relax solver noise (tiny crinkles) while keeping real folds.
    m = obj.modifiers.new("relax", "SMOOTH")
    m.factor = 0.5
    m.iterations = 3
    bpy.ops.object.modifier_apply(modifier=m.name)


# ---------------------------------------------------------------------------
# Finishing: ribs, hems, thickness
# ---------------------------------------------------------------------------

def classify_loops(bm):
    """Boundary loops tagged neck (highest), hem (lowest) or cuff (the rest)."""
    loops = [l for l in boundary_loops(bm) if len(l) > 6]
    zavg = lambda l: sum(v.co.z for v in l) / len(l)
    loops.sort(key=zavg)
    out = []
    for i, l in enumerate(loops):
        kind = "hem" if i == 0 else "neck" if i == len(loops) - 1 else "cuff"
        out.append((kind, l))
    return out


def add_rib(obj, kind_wanted, height, lean):
    """Knit rib band standing up from an edge loop (crew collar): `height` up, leaning `lean` toward
    the neck axis. Its faces are marked as accent (two-tone colour)."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    acc = bm.faces.layers.int.get("accent") or bm.faces.layers.int.new("accent")
    n = LM["neck"]
    for kind, loop in classify_loops(bm):
        if kind != kind_wanted:
            continue
        prev = loop
        for step in (0.5, 1.0):
            new = []
            for v in loop:
                d = Vector((n.x - v.co.x, n.y - v.co.y, 0))
                d = d.normalized() if d.length > 1e-6 else d
                new.append(bm.verts.new(v.co + Vector((0, 0, height * step)) + d * lean * step))
            for i in range(len(loop)):
                j = (i + 1) % len(loop)
                f = bm.faces.new((prev[i], prev[j], new[j], new[i]))
                f[acc] = 1
            prev = new
    bm.normal_update()
    bm.to_mesh(obj.data)
    bm.free()


def finish(obj, thickness=0.0, cuff_accent=0.018, hem_accent=0.0, top_accent=0.0, edge=0.0018,
           stitch_rgb=FABRIC):
    """Straightened, finished edges; edge distance + accent attributes per vertex; normals."""
    smooth_boundaries(obj, iterations=8, k=0.5)
    push_out(obj)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.normal_update()
    for kind, loop in classify_loops(bm):
        # Finished edge: the folded hem / binding gives the cut edge real thickness.
        trims().stitch([(v.co.copy(), v.normal.copy()) for v in loop], radius=edge, lift=0.0,
                       rgb=FABRIC, closed=True)
        # A row of stitching just inside it.
        inner = []
        for v in loop:
            into = Vector()
            for e in v.link_edges:
                if not e.is_boundary:
                    into += (e.other_vert(v).co - v.co).normalized()
            if into.length > 1e-6:
                inner.append((v.co + into.normalized() * 0.009, v.normal.copy()))
        if stitch_rgb is not None and len(inner) > 4:
            trims().stitch(inner, radius=0.0005, lift=0.0008, rgb=stitch_rgb, closed=True)
    bm.free()
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.verts.ensure_lookup_table()
    acc_f = bm.faces.layers.int.get("accent")
    import heapq
    dist = {v.index: math.inf for v in bm.verts}
    seeds = {}
    for kind, loop in classify_loops(bm):
        for v in loop:
            seeds[v.index] = kind
    near = {}
    heap = [(0.0, i, k) for i, k in seeds.items()]
    for d, i, k in heap:
        dist[i] = 0.0
        near[i] = k
    heapq.heapify(heap)
    while heap:
        d, i, k = heapq.heappop(heap)
        if d > dist[i]:
            continue
        v = bm.verts[i]
        for e in v.link_edges:
            o = e.other_vert(v)
            nd = d + e.calc_length()
            if nd < dist[o.index]:
                dist[o.index] = nd
                near[o.index] = k
                heapq.heappush(heap, (nd, o.index, k))
    accent = [0.0] * len(bm.verts)
    for v in bm.verts:
        k = near.get(v.index)
        if ((k == "cuff" and dist[v.index] < cuff_accent) or (k == "hem" and dist[v.index] < hem_accent)
                or (k == "neck" and dist[v.index] < top_accent)):
            accent[v.index] = 1.0
        if acc_f and any(f[acc_f] for f in v.link_faces):
            accent[v.index] = 1.0
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    me = obj.data
    a = me.attributes.new("_accent", "FLOAT", "POINT")
    a.data.foreach_set("value", accent)
    e = me.attributes.new("_edge", "FLOAT", "POINT")
    e.data.foreach_set("value", [min(dist[i], 1.0) for i in range(len(me.vertices))])
    # Normals point away from the body (cloth sim keeps winding; make it outward).
    if thickness:
        bpy.context.view_layer.objects.active = obj
        m = obj.modifiers.new("thick", "SOLIDIFY")
        m.thickness = thickness
        m.offset = -1
        m.use_rim = True
        m.use_even_offset = True
        bpy.ops.object.modifier_apply(modifier=m.name)
    for p in obj.data.polygons:
        p.use_smooth = True


# ---------------------------------------------------------------------------
# Trims: topstitching, belt loops, rivets, buttons (real geometry on the draped surface)
# ---------------------------------------------------------------------------

METAL = (0.62, 0.55, 0.42)    # plain brass hardware, no marks


class Surface:
    """Ray casts onto a draped garment."""

    def __init__(self, obj):
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        self.tree = BVHTree.FromBMesh(bm)
        bm.free()

    def from_dir(self, x, z, direction, y_far=1.0):
        """Point on the garment hit by a ray at (x, z) travelling along +y (direction=1, from the
        front) or -y (direction=-1, from the back). Returns (point, normal) or None."""
        o = Vector((x, -y_far * direction, z))
        hit = self.tree.ray_cast(o, Vector((0, direction, 0)))
        return (hit[0], hit[1]) if hit[0] is not None else None

    def at_angle(self, z, cx, cy, deg):
        """Hit at height z in direction `deg` from the axis: 0 = front (-y), 90 = the body's left (+x)."""
        a = math.radians(deg)
        d = Vector((math.sin(a), -math.cos(a), 0))
        hit = self.tree.ray_cast(Vector((cx, cy, z)) + d, -d)
        return (hit[0], hit[1]) if hit[0] is not None else None

    def ring(self, z, cx, cy, n=96):
        """Points around the garment at height z, cast inward from outside."""
        out = []
        for k in range(n):
            a = 2 * math.pi * k / n
            d = Vector((math.cos(a), math.sin(a), 0))
            o = Vector((cx, cy, z)) + d * 1.0
            hit = self.tree.ray_cast(o, -d)
            if hit[0] is not None:
                out.append((hit[0], hit[1]))
        return out


class Trims:
    """Collects trim geometry (one mesh, coloured per vertex)."""

    def __init__(self):
        self.bm = bmesh.new()
        self.col = self.bm.loops.layers.color.new("Col")

    def _paint(self, faces, rgb):
        """Vertex colour; alpha 0 marks parts drawn in the garment's fabric (belt loops, edges)."""
        c = (0.5, 0.5, 0.5, 0.0) if rgb == FABRIC else (*rgb, 1.0)
        for f in faces:
            for l in f.loops:
                l[self.col] = c

    def stitch(self, pts, radius=0.0007, lift=0.0012, rgb=THREAD, closed=False, dash=0.0):
        """A row of stitching along surface points [(point, normal)], as a thin tube."""
        if len(pts) < 2:
            return
        path = [p + n * lift for p, n in pts]
        # Resample to even 3 mm steps.
        even = [path[0]]
        acc = 0.0
        for a, b in zip(path, path[1:] + ([path[0]] if closed else [])):
            seg = (b - a).length
            steps = max(1, int(seg / 0.003))
            for i in range(1, steps + 1):
                even.append(a.lerp(b, i / steps))
        sides = 4
        rings = []
        for i, c in enumerate(even):
            t = (even[min(i + 1, len(even) - 1)] - even[max(i - 1, 0)])
            if t.length < 1e-9:
                t = Vector((0, 0, 1))
            t.normalize()
            u = t.orthogonal().normalized()
            w = t.cross(u)
            rings.append([self.bm.verts.new(c + (u * math.cos(2 * math.pi * k / sides) + w * math.sin(2 * math.pi * k / sides)) * radius)
                          for k in range(sides)])
        faces = []
        for i in range(len(rings) - 1):
            if dash and (i // max(1, int(dash / 0.003))) % 2:
                continue
            r0, r1 = rings[i], rings[i + 1]
            for k in range(sides):
                faces.append(self.bm.faces.new((r0[k], r0[(k + 1) % sides], r1[(k + 1) % sides], r1[k])))
        self._paint(faces, rgb)

    def box(self, centre, normal, up, size, rgb):
        """A small box on the surface (belt loop): size = (width, height, depth)."""
        n = normal.normalized()
        u = (up - n * up.dot(n)).normalized()
        r = u.cross(n)
        w, h, d = size
        c = centre + n * d / 2
        corners = []
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    corners.append(self.bm.verts.new(c + r * sx * w / 2 + u * sy * h / 2 + n * sz * d / 2))
        idx = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        faces = [self.bm.faces.new([corners[i] for i in q]) for q in idx]
        self._paint(faces, rgb)

    def stud(self, centre, normal, radius, height, rgb):
        """A rivet or button: a short cylinder standing on the surface."""
        n = normal.normalized()
        u = n.orthogonal().normalized()
        w = n.cross(u)
        seg = 12
        base = [self.bm.verts.new(centre + (u * math.cos(2 * math.pi * k / seg) + w * math.sin(2 * math.pi * k / seg)) * radius) for k in range(seg)]
        top = [self.bm.verts.new(v.co + n * height) for v in base]
        faces = [self.bm.faces.new((base[k], base[(k + 1) % seg], top[(k + 1) % seg], top[k])) for k in range(seg)]
        faces.append(self.bm.faces.new(top))
        self._paint(faces, rgb)

    def to_object(self, name="trim"):
        mesh = bpy.data.meshes.new(name)
        self.bm.normal_update()
        self.bm.to_mesh(mesh)
        self.bm.free()
        for p in mesh.polygons:
            p.use_smooth = True
        o = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(o)
        return o


def jeans_trims(obj, waist_z, crotch_z, hem_z, style="jeans"):
    """Trouser construction. style: jeans (contrast thread, rivets, curved pockets, five-sided back
    pockets, yoke), chinos (tonal thread, slanted pockets, back welt pockets), cargo (chinos plus
    flapped side cargo pockets and flapped back pockets)."""
    surf = Surface(obj)
    t = trims()
    thread = THREAD if style == "jeans" else FABRIC
    cy = sum(v.co.y for v in obj.data.vertices) / len(obj.data.vertices)
    # Waistband: two rows of stitching around the top, belt loops.
    for dz in (0.006, 0.034):
        ring = surf.ring(waist_z - dz, 0.0, cy)
        t.stitch(ring, closed=True, rgb=thread)
    for ang in (-40, 40, -95, 95, -150, 150, 180):
        h = surf.at_angle(waist_z - 0.02, 0.0, cy, ang)
        if h:
            t.box(h[0], h[1], Vector((0, 0, 1)), (0.011, 0.048, 0.004), FABRIC)

    # Fly: J-shaped double stitch, left of centre, and the button.
    for off in (0.0, 0.006):
        pts = []
        for i in range(24):
            k = i / 23
            z = waist_z - 0.04 - k * (waist_z - 0.04 - (crotch_z + 0.05))
            x = 0.036 + off if k < 0.75 else (0.036 + off) * (1 - (k - 0.75) / 0.25) ** 0.6
            h = surf.from_dir(x, z, 1)
            if h:
                pts.append(h)
        t.stitch(pts, rgb=thread)
    h = surf.from_dir(0.0, waist_z - 0.02, 1)
    if h:
        t.stud(h[0], h[1], 0.0075, 0.004, METAL if style == "jeans" else BUTTON)
    # Front pockets: curved (jeans) or slanted (chinos, cargo) openings.
    for side in (1, -1):
        pts = []
        for i in range(20):
            k = i / 19
            if style == "jeans":
                x = side * (0.085 + 0.09 * math.sin(k * math.pi / 2))
                z = waist_z - 0.035 - 0.08 * (1 - math.cos(k * math.pi / 2))
            else:
                x = side * (0.105 + 0.06 * k)
                z = waist_z - 0.035 - 0.15 * k
            h = surf.from_dir(x, z, 1)
            if h:
                pts.append(h)
        t.stitch(pts, rgb=thread)
        if pts and style == "jeans":
            t.stud(pts[0][0], pts[0][1], 0.003, 0.002, METAL)
    if style == "jeans":
        # Back pockets: five-sided patches, double stitched.
        for side in (1, -1):
            cx = side * 0.085
            top, bot = waist_z - 0.07, waist_z - 0.21
            shape = [(-0.07, top), (0.07, top), (0.062, bot + 0.03), (0.0, bot), (-0.062, bot + 0.03)]
            for inset in (0.0, 0.005):
                pts = []
                for a, b in zip(shape, shape[1:] + shape[:1]):
                    for i in range(10):
                        k = i / 10
                        x = cx + (a[0] + (b[0] - a[0]) * k) * (1 - inset * 6)
                        z = a[1] + (b[1] - a[1]) * k - inset * (1 if a[1] == top and b[1] == top else 0)
                        h = surf.from_dir(x, z, -1)
                        if h:
                            pts.append(h)
                t.stitch(pts, closed=True)
        # Back yoke seam.
        pts = []
        for i in range(40):
            x = -0.17 + 0.34 * i / 39
            z = waist_z - 0.05 - 0.045 * (1 - abs(x) / 0.17)
            h = surf.from_dir(x, z, -1)
            if h:
                pts.append(h)
        t.stitch(pts)
    else:
        # Back welt pockets: a narrow slit (two rows) and a button.
        for side in (1, -1):
            for dz in (0.0, 0.008):
                pts = [h for h in (surf.from_dir(side * 0.085 + (k / 12 - 0.5) * 0.12, waist_z - 0.08 - dz, -1)
                                   for k in range(13)) if h]
                t.stitch(pts, radius=0.0009, rgb=FABRIC)
            h = surf.from_dir(side * 0.085, waist_z - 0.065, -1)
            if h:
                t.stud(h[0], h[1], 0.005, 0.002, BUTTON)
    if style == "cargo":
        # Flapped cargo pockets on the outer thighs.
        for side in (1, -1):
            z0 = (waist_z + crotch_z) / 2 - 0.12
            pts = []
            for k in range(41):
                u = k / 40
                # rectangle 0.17 tall x 0.14 deep around the side of the thigh, cast from the side
                if u < 0.25:
                    zz, yy = z0, -0.07 + 0.56 * u
                elif u < 0.5:
                    zz, yy = z0 - 0.17 * (u - 0.25) / 0.25, 0.07
                elif u < 0.75:
                    zz, yy = z0 - 0.17, 0.07 - 0.56 * (u - 0.5)
                else:
                    zz, yy = z0 - 0.17 + 0.17 * (u - 0.75) / 0.25, -0.07
                hit = surf.tree.ray_cast(Vector((side * 1.0, cy + yy, zz)), Vector((-side, 0, 0)))
                if hit[0] is not None:
                    pts.append((hit[0], hit[1]))
            t.stitch(pts, radius=0.0014, lift=0.004, rgb=FABRIC, closed=True)
            flap = []
            for k in range(21):
                hit = surf.tree.ray_cast(Vector((side * 1.0, cy - 0.075 + 0.15 * k / 20, z0 + 0.012)), Vector((-side, 0, 0)))
                if hit[0] is not None:
                    flap.append((hit[0], hit[1]))
            t.stitch(flap, radius=0.0035, lift=0.006, rgb=FABRIC)
    # Outseams down both legs and hem stitching.
    for side in (1, -1):
        pts = []
        z = waist_z - 0.05
        while z > hem_z + 0.01:
            o = Vector((side * 1.0, cy, z))
            hit = surf.tree.ray_cast(o, Vector((-side, 0, 0)))
            if hit[0] is not None:
                pts.append((hit[0], hit[1]))
            z -= 0.01
        t.stitch(pts, rgb=thread)



# ---------------------------------------------------------------------------
# Garments
# ---------------------------------------------------------------------------

def neckline_keep(co, front_drop, back_drop, width):
    """False inside a round neckline: within `width` of the neck axis and above the drop line."""
    n = LM["neck"]
    d = math.hypot(co.x - n.x, co.y - n.y)
    front = max(0.0, (n.y - co.y) / max(d, 1e-6))  # 1 at the front (-y)
    drop = back_drop + (front_drop - back_drop) * front ** 1.5
    return not (d < width and co.z > n.z - drop)


def armpit_z():
    return LM["shoulder_l"].z - 0.11


def v_keep(co, depth, width):
    """False inside a V opening at the front: `depth` below the neck base, `width` at the top."""
    n = LM["neck"]
    if co.y > n.y + 0.02:  # back half: plain round neck
        return True
    top = n.z + 0.02
    bottom = n.z - depth
    if co.z < bottom:
        return True
    half = width * (co.z - bottom) / (top - bottom)
    return abs(co.x - n.x) > half


def make_top(body, parts, ts, *, hem=-0.03, sleeve=0.55, neck=("crew", 0.055, 0.018, 0.078),
             ease=0.008, sleeve_ease=0.02, drape_from=0.72, fabric="jersey", frames=60,
             tank=False, cuff_rib=0.0, hem_rib=0.0, length_extra=0.0):
    """Any top: torso from `hem` (m relative to the hip joints) to the neckline, sleeves to arm t
    `sleeve` (0 shoulder, 1 elbow, 2 wrist; 0 = sleeveless). `cuff_rib` / `hem_rib`: height of a
    gathered rib band (bombers, sweatshirts)."""
    body_co = [v.co.copy() for v in body.data.vertices]
    hip_z = (LM["hip_l"].z + LM["hip_r"].z) / 2
    hem_z = hip_z + hem
    kind = neck[0]

    def neck_ok(co):
        if kind == "crew":
            return neckline_keep(co, neck[1], neck[2], neck[3])
        if kind == "v":  # ("v", depth, width): round at the back, V at the front
            return neckline_keep(co, 0.02, 0.018, 0.08) and v_keep(co, neck[1], neck[2])
        return True

    def keep(i):
        co, p = body_co[i], parts[i]
        if p in (P["torso"], P["upperleg"]):
            if co.z < hem_z or not neck_ok(co):
                return False
            if tank and co.z > armpit_z() - 0.02:
                # Straps: only the band between the neckline and the armhole.
                return abs(co.x) < tank
            return True
        if sleeve <= 0:
            return False
        return p in (P["upperarm"], P["lowerarm"]) and ts[i] <= sleeve

    obj, src = region_mesh(body, keep)
    smooth_boundaries(obj)
    tpart = [P["torso"] if parts[i] == P["upperleg"] and body_co[i].z > hem_z - 0.05 else parts[i]
             for i in range(len(parts))]
    loosen_torso(obj, src, tpart, ts, body_co, ease=ease, drape_from=drape_from)
    if sleeve > 0:
        loosen_sleeves(obj, src, parts, ts, body_co, ease=sleeve_ease)
    # Rib bands are knitted tighter: pull them in to the skin (their cut lengths stay short, so
    # the cloth above them blouses over, as on a bomber or a sweatshirt).
    if hem_rib or cuff_rib:
        for vi, si in enumerate(src):
            co = body_co[si]
            rib = (hem_rib and parts[si] in (P["torso"], P["upperleg"]) and co.z < hem_z + hem_rib) or (
                cuff_rib and parts[si] in (P["upperarm"], P["lowerarm"]) and ts[si] > sleeve - cuff_rib)
            if rib:
                v = obj.data.vertices[vi]
                v.co = body_co[si] + (v.co - body_co[si]) * 0.25
    # A top rests on the shoulders: hold the shoulder line so the cloth can't slide off.
    n = LM["neck"]
    pin = [vi for vi, si in enumerate(src)
           if body_co[si].z > n.z - 0.05 and math.hypot(body_co[si].x - n.x, body_co[si].y - n.y) < 0.14]
    simulate(obj, body, fabric, frames=frames, pin=pin)
    TOP["hem_z"], TOP["hem_rib"], TOP["cuff_rib"], TOP["sleeve"] = hem_z, hem_rib, cuff_rib, sleeve
    return obj


TOP = {}
BUTTON = (0.9, 0.88, 0.83)
DARK_METAL = (0.32, 0.31, 0.3)


def add_collar(obj, width=0.05, stand=0.012, accent=True):
    """A shirt collar around the neck opening: a band that stands up `stand` then turns down and
    lies on the shoulders, `width` wide. Along a V opening it becomes the lapel (camp collar)."""
    surf = Surface(obj)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    acc = bm.faces.layers.int.get("accent") or bm.faces.layers.int.new("accent")
    n = LM["neck"]
    neck = next((l for k, l in classify_loops(bm) if k == "neck"), None)
    if neck is None:
        bm.free()
        return
    rows = [neck]
    ring_up, ring_fold, ring_out = [], [], []
    for v in neck:
        d = Vector((v.co.x - n.x, v.co.y - n.y, 0))
        d = d.normalized() if d.length > 1e-6 else Vector((0, 1, 0))
        # Lower on the front (lapel side), standing at the back.
        front = max(0.0, -d.y)
        st = stand * (1 - 0.7 * front)
        up = v.co + Vector((0, 0, st)) + d * 0.003
        fold = v.co + Vector((0, 0, st + 0.004)) + d * 0.010
        leaf = v.co + d * (0.012 + 0.35 * width) + Vector((0, 0, st - width))
        loc, nrm, _i, _d = surf.tree.find_nearest(leaf)
        if loc is not None:
            leaf = loc + nrm * 0.005
        ring_up.append(bm.verts.new(up))
        ring_fold.append(bm.verts.new(fold))
        ring_out.append(bm.verts.new(leaf))
    rows += [ring_up, ring_fold, ring_out]
    m = len(neck)
    for r0, r1 in zip(rows, rows[1:]):
        for i in range(m - 1):
            f = bm.faces.new((r0[i], r0[i + 1], r1[i + 1], r1[i]))
            f[acc] = 1 if accent else 0
    bm.normal_update()
    bm.to_mesh(obj.data)
    bm.free()


def placket(obj, top_z, bottom_z, buttons=6, rgb=BUTTON, stitch=FABRIC):
    """Centre-front button placket: two stitch lines and evenly spaced buttons."""
    surf = Surface(obj)
    t = trims()
    for x in (-0.016, 0.016):
        pts = [h for h in (surf.from_dir(x, top_z - k * (top_z - bottom_z) / 40, 1) for k in range(41)) if h]
        t.stitch(pts, radius=0.0005, rgb=stitch)
    for k in range(buttons):
        z = top_z - 0.02 - k * (top_z - bottom_z - 0.06) / max(1, buttons - 1)
        h = surf.from_dir(0.0, z, 1)
        if h:
            t.stud(h[0] + h[1] * 0.001, h[1], 0.0058, 0.0025, rgb)


def zip_front(obj, top_z, bottom_z):
    """Centre-front zip: tape, teeth and a pull."""
    surf = Surface(obj)
    t = trims()
    pts = [h for h in (surf.from_dir(0.0, bottom_z + k * (top_z - bottom_z) / 60, 1) for k in range(61)) if h]
    t.stitch(pts, radius=0.0028, lift=0.001, rgb=DARK_METAL)
    for x in (-0.009, 0.009):
        side = [h for h in (surf.from_dir(x, bottom_z + k * (top_z - bottom_z) / 40, 1) for k in range(41)) if h]
        t.stitch(side, radius=0.0005, lift=0.0008, rgb=FABRIC)
    if pts:
        p, nrm = pts[-1]
        t.box(p + nrm * 0.004 - Vector((0, 0, 0.02)), nrm, Vector((0, 0, 1)), (0.009, 0.026, 0.003), DARK_METAL)


def patch_pocket(obj, cx, top, w, h, front=1, flap=False):
    """A stitched patch pocket (outline, double top edge, optional flap with a button)."""
    surf = Surface(obj)
    t = trims()
    shape = [(-w / 2, top), (w / 2, top), (w / 2, top - h), (-w / 2, top - h)]
    pts = []
    for a, b in zip(shape, shape[1:] + shape[:1]):
        for i in range(12):
            k = i / 12
            hit = surf.from_dir(cx + a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, front)
            if hit:
                pts.append(hit)
    t.stitch(pts, radius=0.0006, lift=0.0012, closed=True)
    if flap:
        f = [h_ for h_ in (surf.from_dir(cx - w / 2 + w * i / 20, top - 0.012 - 0.01 * (1 - abs(i - 10) / 10), front)
                           for i in range(21)) if h_]
        t.stitch(f, radius=0.0012, lift=0.0015, rgb=FABRIC)
        hit = surf.from_dir(cx, top - 0.02, front)
        if hit:
            t.stud(hit[0] + hit[1] * 0.002, hit[1], 0.005, 0.002, BUTTON)
    return pts


def add_hood(body, garment):
    """A hood worn down: a double layer of fleece lying on the upper back, rounded at the bottom,
    rising to the neckline at the sides, settled by the cloth solver onto the hoodie."""
    body_co = [v.co for v in body.data.vertices]
    parts = BODY["parts"]
    n = LM["neck"]
    top, depth, half = n.z + 0.03, 0.24, 0.13

    def keep(i):
        co = body_co[i]
        if parts[i] not in (P["torso"], P["neck"]) or co.y < n.y + 0.01:
            return False
        return (co.x / half) ** 2 + ((top - co.z) / depth) ** 2 < 1.0 and co.z < top
    hood, _src = region_mesh(body, keep)
    hood.name = "hood"
    smooth_boundaries(hood)
    bm = bmesh.new()
    bm.from_mesh(hood.data)
    bm.normal_update()
    for v in bm.verts:
        # Lies over the hoodie, fuller in the middle where the hood's fabric gathers.
        k = 1 - min(1.0, abs(v.co.x) / half)
        v.co = v.co + v.normal * (0.024 + 0.016 * k)
    bm.to_mesh(hood.data)
    bm.free()
    pin = [v.index for v in hood.data.vertices if v.co.z > top - 0.035]
    simulate(hood, body, "fleece", frames=30, pin=pin, colliders=(garment,), smooth_body=False)
    push_out(hood, 0.03)
    # Centre seam down the hood.
    surf = Surface(hood)
    seam = [h for h in (surf.from_dir(0.0, top - 0.01 - k * (depth - 0.03) / 20, -1) for k in range(21)) if h]
    trims().stitch(seam, radius=0.0007, lift=0.001, rgb=FABRIC)
    bpy.ops.object.select_all(action="DESELECT")
    garment.select_set(True)
    hood.select_set(True)
    bpy.context.view_layer.objects.active = garment
    bpy.ops.object.join()
    return garment


def camp_shirt(body, parts, ts, fit="regular"):
    spec = {
        "regular": dict(hem=-0.06, sleeve=0.6, ease=0.012, sleeve_ease=0.035),
        "relaxed": dict(hem=-0.09, sleeve=0.72, ease=0.025, sleeve_ease=0.045, drape_from=0.8),
    }[fit]
    obj = make_top(body, parts, ts, neck=("crew", 0.07, 0.012, 0.062), fabric="shirting", **spec)
    add_collar(obj, width=0.045, stand=0.01)
    smooth_subdivide(obj)
    finish(obj, cuff_accent=0.0, edge=0.0015)
    placket(obj, LM["neck"].z - 0.07, TOP["hem_z"] + 0.02, buttons=6)
    return obj


def overshirt(body, parts, ts, fit="regular"):
    spec = {
        "regular": dict(hem=-0.08, ease=0.02, sleeve_ease=0.03),
        "oversized": dict(hem=-0.12, ease=0.035, sleeve_ease=0.045, drape_from=0.8),
    }[fit]
    obj = make_top(body, parts, ts, sleeve=1.92, neck=("crew", 0.03, 0.012, 0.062),
                   fabric="twill", **spec)
    add_collar(obj, width=0.038, stand=0.026)
    smooth_subdivide(obj)
    finish(obj, cuff_accent=0.05, edge=0.002)
    placket(obj, LM["neck"].z - 0.02, TOP["hem_z"] + 0.02, buttons=7)
    for side in (1, -1):
        patch_pocket(obj, side * 0.09, LM["neck"].z - 0.1, 0.11, 0.13, flap=True)
    return obj


def hoodie(body, parts, ts, fit="regular"):
    spec = {
        "regular": dict(hem=-0.05, ease=0.018, sleeve_ease=0.03),
        "oversized": dict(hem=-0.1, ease=0.035, sleeve_ease=0.05, drape_from=0.82),
    }[fit]
    obj = make_top(body, parts, ts, sleeve=1.96, neck=("crew", 0.03, 0.012, 0.072), fabric="fleece",
                   cuff_rib=0.25, hem_rib=0.065, **spec)
    obj = add_hood(body, obj)
    smooth_subdivide(obj)
    finish(obj, cuff_accent=0.06, hem_accent=0.065, edge=0.0025)
    zip_front(obj, LM["neck"].z + 0.01, TOP["hem_z"] + 0.005)
    surf = Surface(obj)
    t = trims()
    # Split front pockets and drawcords.
    for side in (1, -1):
        pts = [h for h in (surf.from_dir(side * (0.05 + 0.03 * k / 20), TOP["hem_z"] + 0.09 + 0.12 * k / 20, 1)
                           for k in range(21)) if h]
        t.stitch(pts, radius=0.0012, lift=0.0015, rgb=FABRIC)
        cord = [h for h in (surf.from_dir(side * 0.035, LM["neck"].z + 0.005 - 0.2 * k / 20, 1) for k in range(21)) if h]
        t.stitch([(p + nrm * 0.006, nrm) for p, nrm in cord], radius=0.0028, lift=0.0, rgb=BUTTON)
    return obj


def bomber(body, parts, ts, fit="regular"):
    spec = {
        "regular": dict(hem=0.0, ease=0.028, sleeve_ease=0.04),
        "oversized": dict(hem=-0.03, ease=0.045, sleeve_ease=0.055, drape_from=0.82),
    }[fit]
    obj = make_top(body, parts, ts, sleeve=1.96, neck=("crew", 0.035, 0.015, 0.075), fabric="nylon",
                   cuff_rib=0.28, hem_rib=0.07, **spec)
    add_rib(obj, "neck", height=0.03, lean=0.004)
    smooth_subdivide(obj)
    finish(obj, cuff_accent=0.07, hem_accent=0.07, edge=0.0028)
    zip_front(obj, LM["neck"].z + 0.03, TOP["hem_z"] + 0.005)
    # Sleeve pocket on the left upper arm.
    return obj


def tee(body, parts, ts, fit="regular"):
    spec = {
        "slim": dict(hem=-0.01, sleeve=0.5, ease=0.004, sleeve_ease=0.012),
        "regular": dict(hem=-0.03, sleeve=0.55, ease=0.008, sleeve_ease=0.02),
        "oversized": dict(hem=-0.08, sleeve=0.9, ease=0.022, sleeve_ease=0.035, drape_from=0.8),
    }[fit]
    obj = make_top(body, parts, ts, **spec)
    add_rib(obj, "neck", height=0.016, lean=0.006)
    smooth_subdivide(obj)
    finish(obj)
    return obj


def tank(body, parts, ts, fit="regular"):
    spec = {
        "slim": dict(hem=-0.02, ease=0.003),
        "regular": dict(hem=-0.05, ease=0.008),
    }[fit]
    obj = make_top(body, parts, ts, sleeve=0, neck=("crew", 0.11, 0.04, 0.072), tank=0.135, **spec)
    smooth_subdivide(obj)
    finish(obj, cuff_accent=0.012)
    return obj


def loosen_legs(obj, src, parts, ts, body_co, ease, taper_to, knee_ease):
    """Straight legs shaped around the leg bones (hip -> knee -> ankle). Above the knee the cloth
    follows the thigh plus ease; below it the tube keeps the knee's width (plus `knee_ease`),
    narrowing by `taper_to` at the hem, instead of following the calf."""
    for side in (1, -1):
        m = lambda p: Vector((p.x * side if side == 1 else -abs(p.x), p.y, p.z)) if side == -1 else p.copy()
        hip, knee, ankle = LM["hip_l"].copy(), LM["knee_l"].copy(), LM["ankle_l"].copy()
        if (hip.x > 0) != (side > 0):
            hip.x, knee.x, ankle.x = -hip.x, -knee.x, -ankle.x

        def radial(co):
            seg = (hip, knee) if co.z > knee.z else (knee, ankle)
            a, b = seg
            ab = b - a
            k = max(0.0, min(1.0, (co - a).dot(ab) / ab.length_squared))
            p = a + ab * k
            return co - p, k, seg is not None and co.z <= knee.z
        leg = [i for i, p in enumerate(parts) if p in (P["upperleg"], P["lowerleg"]) and body_co[i].x * side > 0]
        near_knee = sorted(radial(body_co[i])[0].length for i in leg if abs(body_co[i].z - knee.z) < 0.03)
        knee_r = (near_knee[int(len(near_knee) * 0.85)] if near_knee else 0.06) + knee_ease
        for vi, si in enumerate(src):
            if parts[si] not in (P["upperleg"], P["lowerleg"]) or body_co[si].x * side <= 0:
                continue
            v = obj.data.vertices[vi]
            d, k, below = radial(v.co)
            r = d.length
            if r < 1e-6:
                continue
            if below:
                want = max(r + ease * 0.6, knee_r * (1 - taper_to * k))
            else:
                # Blend into the straight lower leg over the 12 cm above the knee.
                blend = max(0.0, 1 - (v.co.z - knee.z) / 0.12)
                want = max(r + ease, knee_r * blend + (r + ease) * (1 - blend))
            want = min(want, r + 0.05)
            v.co = v.co + d.normalized() * (want - r)


def pants(body, parts, ts, rise=0.07, hem_above_ankle=0.0, ease=0.012, taper=0.12, knee_ease=0.02,
          fabric="denim", details="jeans", stack=0.0):
    body_co = [v.co.copy() for v in body.data.vertices]
    hip_z = (LM["hip_l"].z + LM["hip_r"].z) / 2
    waist_z = hip_z + rise
    hem_z = LM["ankle_l"].z + 0.02 + hem_above_ankle

    def keep(i):
        co, p = body_co[i], parts[i]
        if p == P["torso"]:
            return co.z <= waist_z
        return p in (P["upperleg"], P["lowerleg"]) and co.z >= hem_z and co.z <= waist_z

    obj, src = region_mesh(body, keep)
    smooth_boundaries(obj)
    loosen_legs(obj, src, parts, ts, body_co, ease, taper, knee_ease)
    # The waistband holds the trousers up: pin the top 3.5 cm. Extra length below the ankle comes
    # to rest on the shoe and stacks into folds.
    pin = [v.index for v in obj.data.vertices if v.co.z > waist_z - 0.035]
    floor = None
    if stack:
        for v in obj.data.vertices:
            if v.co.z < LM["ankle_l"].z + 0.06:
                v.co.z -= stack * (LM["ankle_l"].z + 0.06 - v.co.z) / 0.06
        me = bpy.data.meshes.new("floor")
        me.from_pydata([(-1, -1, 0.045), (1, -1, 0.045), (1, 1, 0.045), (-1, 1, 0.045)], [], [(0, 1, 2, 3)])
        floor = bpy.data.objects.new("floor", me)
        bpy.context.scene.collection.objects.link(floor)
    simulate(obj, body, fabric, frames=60 if stack else 50, pin=pin, colliders=(floor,) if floor else ())
    if floor:
        bpy.data.objects.remove(floor, do_unlink=True)
        hem_z = min(v.co.z for v in obj.data.vertices)
    smooth_subdivide(obj)
    thread = THREAD if details == "jeans" else FABRIC
    finish(obj, cuff_accent=0.0, top_accent=0.04, edge=0.0024, stitch_rgb=thread)
    crotch_z = min(v.co.z for v in body.data.vertices if abs(v.co.x) < 0.01 and v.co.z > hem_z + 0.3)
    jeans_trims(obj, waist_z, crotch_z, hem_z, style=details)
    return obj


def jeans(body, parts, ts, fit="straight"):
    spec = {
        "slim": dict(ease=0.006, taper=0.3, knee_ease=0.004, stack=0.05),
        "straight": dict(stack=0.04),
        "relaxed": dict(ease=0.02, taper=0.05, knee_ease=0.035, stack=0.04),
    }[fit]
    return pants(body, parts, ts, **spec)


def chinos(body, parts, ts, fit="regular"):
    spec = {
        "slim": dict(ease=0.007, taper=0.3, knee_ease=0.006),
        "regular": dict(ease=0.012, taper=0.18, knee_ease=0.018),
    }[fit]
    return pants(body, parts, ts, hem_above_ankle=0.025, fabric="twill", details="chinos", **spec)


def cargo(body, parts, ts, fit="relaxed"):
    spec = {
        "regular": dict(ease=0.015, taper=0.2, knee_ease=0.022),
        "relaxed": dict(ease=0.026, taper=0.22, knee_ease=0.035),
    }[fit]
    return pants(body, parts, ts, fabric="twill", details="cargo", **spec)


GARMENTS = {"tee": tee, "tank": tank, "camp": camp_shirt, "overshirt": overshirt, "hoodie": hoodie,
            "bomber": bomber, "jeans": jeans, "chinos": chinos, "cargo": cargo}
# Script name -> app catalogue id.
GARMENT_IDS = {"tee": "crew-neck-tshirt", "tank": "tank-top", "camp": "camp-collar-shirt",
               "overshirt": "overshirt", "hoodie": "zip-up-hoodie", "bomber": "bomber-jacket",
               "jeans": "straight-jeans", "chinos": "chinos", "cargo": "cargo-pants"}


# ---------------------------------------------------------------------------
# Export with a binding to the app's body
# ---------------------------------------------------------------------------

def read_glb_body(path):
    """Positions (Blender space) and triangles of the 'body' mesh in the app's human.glb, in the
    exact vertex order the app sees."""
    import json
    import struct
    import numpy as np
    data = open(path, "rb").read()
    jlen = struct.unpack_from("<I", data, 12)[0]
    gl = json.loads(data[20:20 + jlen])
    bin_off = 20 + jlen + 8
    def acc(i):
        a = gl["accessors"][i]
        bv = gl["bufferViews"][a["bufferView"]]
        off = bin_off + bv.get("byteOffset", 0) + a.get("byteOffset", 0)
        comps = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[a["type"]]
        dt = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}[a["componentType"]]
        return np.frombuffer(data, dtype=dt, count=a["count"] * comps, offset=off).reshape(a["count"], comps)
    node = next(n for n in gl["nodes"] if n.get("name") == "body")
    mesh = gl["meshes"][node["mesh"]]
    if len(mesh["primitives"]) != 1:
        raise SystemExit("body has several primitives; binding assumes one")
    prim = mesh["primitives"][0]
    pos = acc(prim["attributes"]["POSITION"])
    idx = acc(prim["indices"]).reshape(-1)
    if any(k in node for k in ("matrix", "rotation", "scale", "translation")):
        raise SystemExit("body node has a transform; binding assumes none")
    # glTF (x, y up, z front) -> Blender (x, -z... ) : blender = (x, -z, y)
    verts = [Vector((float(x), float(-z), float(y))) for x, y, z in pos]
    tris = [tuple(int(i) for i in idx[k:k + 3]) for k in range(0, len(idx), 3)]
    part = [int(round(float(p))) for p in acc(prim["attributes"]["_PART"]).reshape(-1)]
    return verts, tris, part


ARM_PARTS = {P["upperarm"], P["lowerarm"], P["hand"]}
ARM_BINDING = {"tee": "upper", "camp": "upper", "overshirt": "full", "hoodie": "full", "bomber": "full"}
ARM_TRIS = set()


def bind(obj, tree, verts, tris, torso_tree=None, torso_tris=None):
    """Per-vertex body binding: nearest body triangle (_bi) and barycentric weights (_bw).
    Fabric that is about as close to the torso as to an arm (the side of a shirt by the armpit)
    binds to the torso, so bigger arms don't push the shirt's side out."""
    from mathutils.interpolate import poly_3d_calc
    obj.data.validate(clean_customdata=False)
    me = obj.data
    bi = me.attributes.new("_bi", "FLOAT_VECTOR", "POINT")
    bw = me.attributes.new("_bw", "FLOAT_VECTOR", "POINT")
    worst = 0.0
    for v in me.vertices:
        loc, _n, f, d = tree.find_nearest(v.co)
        t = tris[f]
        if torso_tree is not None and t in ARM_TRIS:
            hit = torso_tree.find_nearest(v.co)
            if hit[0] is not None and hit[3] < d + 0.03:
                loc, _n, f2, d = hit
                t = torso_tris[f2]
        worst = max(worst, d)
        w = poly_3d_calc([verts[t[0]], verts[t[1]], verts[t[2]]], loc)
        bi.data[v.index].vector = (float(t[0]), float(t[1]), float(t[2]))
        bw.data[v.index].vector = tuple(w)
    if "accent" in me.attributes:
        me.attributes.remove(me.attributes["accent"])
    return worst


def bind_and_export(obj, garment_id, fit, out_dir, uvs=False):
    verts, tris, part = read_glb_body(HUMAN_GLB)
    tree = BVHTree.FromPolygons(verts, tris)
    ARM_TRIS.clear()
    # Bind only to the body parts the garment covers: hands never; forearms only for long sleeves;
    # upper arms only for garments with sleeves. Otherwise fabric next to a muscular or hanging arm
    # would be dragged around by it.
    arms = ARM_BINDING.get(GARMENT, "none")
    banned = {P["hand"]}
    if arms != "full":
        banned.add(P["lowerarm"])
    if arms == "none":
        banned.add(P["upperarm"])
    tris = [t for t in tris if sum(part[i] in banned for i in t) < 2]
    tree = BVHTree.FromPolygons(verts, tris)
    ARM_TRIS.update(t for t in tris if sum(part[i] in ARM_PARTS for i in t) >= 2)
    torso_tris = [t for t in tris if t not in ARM_TRIS]
    torso_tree = BVHTree.FromPolygons(verts, torso_tris)
    parts = [("fabric", obj)]
    if trims_object():
        parts.append(("trim", TRIMS["obj"]))
    for o in list(bpy.data.objects):
        o.select_set(False)
    for name, o in parts:
        worst = bind(o, tree, verts, tris, torso_tree, torso_tris)
        o.name = name
        o.data.name = name
        o.select_set(True)
        print(name, len(o.data.vertices), "verts; max bind distance", round(worst, 3))
    os.makedirs(out_dir, exist_ok=True)
    path = os.path.join(out_dir, f"{garment_id}-{fit}.glb")
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True, export_apply=True,
        export_texcoords=uvs, export_normals=True, export_attributes=True, export_materials="NONE",
        export_vertex_color="ACTIVE", export_morph=False, export_skins=False, export_animations=False,
        export_yup=True)
    print("exported", path, os.path.getsize(path), "bytes")


# ---------------------------------------------------------------------------
# Preview render
# ---------------------------------------------------------------------------

def render(path, garment, body):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 24
    scene.cycles.device = "CPU"
    scene.render.resolution_x = 900
    scene.render.resolution_y = 1000
    world = bpy.data.worlds.new("w")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.92, 0.89, 0.85, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.6
    scene.world = world
    def mat(name, rgb, rough):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = (*rgb, 1)
        b.inputs["Roughness"].default_value = rough
        return m
    body.data.materials.clear()
    body.data.materials.append(mat("skin", (0.55, 0.38, 0.28), 0.5))
    garment.data.materials.append(mat("cloth", (0.12, 0.2, 0.42), 0.9))
    for o in (garment,):
        for p in o.data.polygons:
            p.use_smooth = True
    for p in body.data.polygons:
        p.use_smooth = True
    tr = trims_object()
    if tr:
        m = bpy.data.materials.new("trim")
        m.use_nodes = True
        nt = m.node_tree
        attr = nt.nodes.new("ShaderNodeVertexColor")
        attr.layer_name = "Col"
        nt.links.new(attr.outputs["Color"], nt.nodes["Principled BSDF"].inputs["Base Color"])
        nt.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.6
        tr.data.materials.append(m)
    sun = bpy.data.objects.new("key", bpy.data.lights.new("key", "AREA"))
    sun.data.energy = 400
    sun.data.size = 2
    sun.location = (1.5, -2.5, 2.8)
    sun.rotation_euler = (math.radians(50), 0, math.radians(30))
    scene.collection.objects.link(sun)
    cams = []
    zc = 1.15 if GARMENT not in ("jeans", *SHOES) else (0.75 if GARMENT == "jeans" else 0.2)
    for name, ang in (("front", 0), ("three", 35), ("side", 90), ("back", 180)):
        cam = bpy.data.objects.new(name, bpy.data.cameras.new(name))
        a = math.radians(ang)
        cam.location = (3.2 * math.sin(a), -3.2 * math.cos(a), zc)
        cam.rotation_euler = (math.radians(90), 0, a)
        cam.data.lens = 220 if GARMENT in SHOES else 70
        scene.collection.objects.link(cam)
        cams.append(cam)
    base, ext = os.path.splitext(path)
    outs = []
    for cam in cams:
        scene.camera = cam
        scene.render.filepath = f"{base}-{cam.name}{ext}"
        bpy.ops.render.render(write_still=True)
        outs.append(scene.render.filepath)
    print("rendered", outs)


# CC0 MakeHuman shoes: app garment id -> (asset, keep its texture as surface detail). The white
# sneaker texture carries stripe/emblem marks that read as a real brand, so only its shape is used.
SHOES = {
    "sneakers": ("low-top-sneakers", "shoes05", False),
    "boots": ("boots", "shoes03", True),
    "loafers": ("loafers", "shoes01", True),
}


def shoe(name):
    """A fitted CC0 shoe on the person body, baked, plus the body. Writes its texture if kept."""
    _gid, asset, keep_texture = SHOES[name]
    objs = eb.make_human(eb.BASIS, with_parts=False)
    body = objs["body"]
    from bl_ext.user_default.mpfb.services import HumanService
    clothes = HumanService.add_mhclo_asset(
        eb.find_mhclo("clothes", asset), body, asset_type="Clothes", subdiv_levels=0, set_up_rigging=True)
    eb.pose_arms(eb.LAST_RIG)
    dg = bpy.context.evaluated_depsgraph_get()
    baked = {}
    for key, o in (("body", body), ("shoe", clothes)):
        mesh = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
        mesh.transform(o.matrix_world)
        baked[key] = (mesh, o.active_material)
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    b = bpy.data.objects.new("body", baked["body"][0])
    s_ = bpy.data.objects.new("shoe", baked["shoe"][0])
    for o in (b, s_):
        bpy.context.scene.collection.objects.link(o)
        for poly in o.data.polygons:
            poly.use_smooth = True
    BODY["obj"] = b
    mat = baked["shoe"][1]
    TEXTURE.clear()
    if keep_texture and mat and mat.node_tree:
        img = next((n.image for n in mat.node_tree.nodes if n.type == "TEX_IMAGE" and n.image
                    and "normal" not in n.image.name.lower()), None)
        if img:
            TEXTURE["image"] = img
    split_sock(s_, name)
    me = s_.data
    me.attributes.new("_accent", "FLOAT", "POINT")
    return s_, b


SOCK = (0.9, 0.89, 0.86)


def split_sock(shoe_obj, name):
    """The CC0 shoes include a sock (its own connected part, reaching above the ankle). Sneakers
    and shoes: the sock becomes a white knit trim. Boots: it is pushed out into a leather ankle
    shaft and keeps the fabric colour."""
    bm = bmesh.new()
    bm.from_mesh(shoe_obj.data)
    bm.verts.ensure_lookup_table()
    seen, socks = set(), set()
    for v in bm.verts:
        if v.index in seen:
            continue
        comp, stack = [], [v]
        seen.add(v.index)
        while stack:
            x = stack.pop()
            comp.append(x)
            for e in x.link_edges:
                o = e.other_vert(x)
                if o.index not in seen:
                    seen.add(o.index)
                    stack.append(o)
        if max(x.co.z for x in comp) > 0.18:
            socks.update(x.index for x in comp)
    if name == "boots":
        uv = bm.loops.layers.uv.active
        for v in bm.verts:
            if v.index in socks:
                v.co = v.co + v.normal * 0.006
                for l in v.link_loops:
                    if uv:
                        l[uv].uv = (0.55, 0.4)  # a plain leather area of the texture
        bm.to_mesh(shoe_obj.data)
        bm.free()
        return
    # Move the sock into a trim object.
    t = trims()
    vmap = {}
    for f in bm.faces:
        if all(v.index in socks for v in f.verts):
            vs = []
            for v in f.verts:
                if v.index not in vmap:
                    vmap[v.index] = t.bm.verts.new(v.co)
                vs.append(vmap[v.index])
            nf = t.bm.faces.new(vs)
            t._paint([nf], SOCK)
    bmesh.ops.delete(bm, geom=[bm.verts[i] for i in socks], context="VERTS")
    bm.to_mesh(shoe_obj.data)
    bm.free()


TEXTURE = {}


def write_texture(out_dir, garment_id, fit):
    img = TEXTURE.get("image")
    if not img:
        return
    copy = img.copy()
    w, h = copy.size
    if max(w, h) > 512:
        k = 512 / max(w, h)
        copy.scale(max(1, int(w * k)), max(1, int(h * k)))
    path = os.path.join(out_dir, f"{garment_id}-{fit}.png")
    copy.filepath_raw = path
    copy.file_format = "PNG"
    copy.save()
    print("texture", path)


def main():
    if GARMENT in SHOES:
        g, body = shoe(GARMENT)
        if RENDER:
            render(RENDER, g, body)
        if OUT_DIR:
            bind_and_export(g, SHOES[GARMENT][0], FIT, OUT_DIR, uvs=bool(TEXTURE))
            write_texture(OUT_DIR, SHOES[GARMENT][0], FIT)
        return
    body, parts, ts = static_body()
    g = GARMENTS[GARMENT](body, parts, ts, fit=FIT)
    zs = [v.co.z for v in g.data.vertices]
    print("garment z range", round(min(zs), 3), round(max(zs), 3), len(zs), "verts")
    if RENDER:
        render(RENDER, g, body)
    if OUT_DIR:
        bind_and_export(g, GARMENT_IDS[GARMENT], FIT, OUT_DIR)


main()
