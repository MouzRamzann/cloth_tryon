"""
Export the app's realistic, fully adjustable human from MakeHuman (MPFB in Blender) as ONE GLB.

  blender --background --python tools/makehuman/export_bodies.py -- <out.glb> [<system_assets.zip>]

The basis is the "person" body (MakeHuman macros at their averages), rigged and posed with the
arms relaxed. Morph targets (absolute shapes; glTF stores them as deltas from the basis):

  p:woman, p:man                presentation bases
  <p>:fat+/-, <p>:muscle+/-     MakeHuman's weight/muscle macros at 1 / 0, per presentation
                                (stored as person + (variant - base), so they add on top of p:*)
  <p>:bust+/-                   cup size, woman and person only
  <axis>+/-                     anatomical targets (arms, chest, abs, thighs ...), on the person body

Eyes, eyebrows, eyelashes and ten hairstyles are fitted by MPFB to the bases and fat variants and get
those morph targets too, so they follow the head. The body also carries a vertex-colour mask
(1 = torso/legs, 0 = arms/hands) for the base layer, and textures are written as 512 px PNGs.

Licences: MakeHuman base mesh, targets and system assets are CC0. MPFB (GPL) is only the tool.
"""
import json
import math
import os
import sys
import zipfile

import bpy

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = os.path.abspath(argv[0] if argv else "assets/models/human.glb")
PACK = os.path.abspath(argv[1]) if len(argv) > 1 else None

bpy.ops.preferences.addon_enable(module="bl_ext.user_default.mpfb")
from bl_ext.user_default.mpfb.services import AssetService, HumanService, LocationService, TargetService  # noqa: E402

PRESENTATIONS = {"woman": 0.0, "man": 1.0, "person": 0.5}
BASIS = "person"
MACRO_AXES = {"fat": "weight", "muscle": "muscle", "bust": "cupsize"}
BUST_FOR = ("woman", "person")

# Anatomical controls: each is applied as the listed MakeHuman targets ("-incr" / "-decr").
LOCAL_AXES = {
    "shoulders": ["measure-shoulder-dist"],
    "chest": ["torso-muscle-pectoral"],
    "back": ["torso-vshape"],
    "arms": ["l-upperarm-muscle", "r-upperarm-muscle", "l-lowerarm-muscle", "r-lowerarm-muscle",
             "l-upperarm-shoulder-muscle", "r-upperarm-shoulder-muscle"],
    "armSize": ["l-upperarm-fat", "r-upperarm-fat", "l-lowerarm-fat", "r-lowerarm-fat"],
    "waist": ["measure-waist-circ"],
    "belly": ["stomach-pregnant"],
    "abs": ["stomach-tone"],
    "hips": ["measure-hips-circ"],
    "glutes": ["buttocks-volume"],
    "thighs": ["l-upperleg-muscle", "r-upperleg-muscle"],
    "thighSize": ["l-upperleg-fat", "r-upperleg-fat"],
    "calves": ["l-lowerleg-muscle", "r-lowerleg-muscle"],
    "neck": ["measure-neck-circ"],
}

PARTS = {
    "eyes": ("eyes", "high-poly"),
    "eyebrows": ("eyebrows", "eyebrow001"),
    "eyelashes": ("eyelashes", "eyelashes01"),
}
# App hairstyle id -> MakeHuman system-asset hair (all CC0).
HAIR = {
    "messy": "short01",
    "crop": "short02",
    "fringe": "short03",
    "slicked": "short04",
    "sidebob": "bob01",
    "wavy": "bob02",
    "long": "long01",
    "ponytail": "ponytail01",
    "braid": "braid01",
    "curly": "afro01",
}


def ensure_assets():
    if AssetService.system_assets_pack_is_installed():
        return
    if not PACK:
        raise SystemExit("System assets are not installed; pass the makehuman_system_assets zip.")
    target = LocationService.get_user_data()
    os.makedirs(target, exist_ok=True)
    with zipfile.ZipFile(PACK) as z:
        z.extractall(target)
    AssetService.update_all_asset_lists()


def find_mhclo(subdir, name):
    for path in AssetService.list_mhclo_assets(subdir):
        if os.path.splitext(os.path.basename(str(path)))[0] == name:
            return str(path)
    raise SystemExit(f"asset not found: {subdir}/{name}")


def macro(presentation, overrides=None):
    m = {"gender": PRESENTATIONS[presentation], "age": 0.5, "muscle": 0.5, "weight": 0.5,
         "proportions": 0.5, "height": 0.5, "cupsize": 0.5, "firmness": 0.5,
         "race": {"asian": 1 / 3, "caucasian": 1 / 3, "african": 1 / 3}}
    m.update(overrides or {})
    return m


# Relaxed standing pose (armature space: z up, -y front).
ARM_DOWN = {"L": (0.13, 0.05, -1.0), "R": (-0.13, 0.05, -1.0)}
FOREARM_BEND_DEG = 8


def pose_arms(rig):
    from mathutils import Matrix, Vector
    bpy.context.view_layer.update()
    for side, target in ARM_DOWN.items():
        pb = rig.pose.bones[f"upperarm01.{side}"]
        head = pb.head.copy()
        cur = (pb.tail - pb.head).normalized()
        tgt = Vector(target).normalized()
        axis = cur.cross(tgt)
        if axis.length > 1e-6:
            rot = Matrix.Rotation(cur.angle(tgt), 4, axis.normalized())
            pb.matrix = Matrix.Translation(head) @ rot @ Matrix.Translation(-head) @ pb.matrix
            bpy.context.view_layer.update()
        fore = rig.pose.bones[f"lowerarm01.{side}"]
        fh = fore.head.copy()
        bend = Matrix.Rotation(-math.radians(FOREARM_BEND_DEG), 4, Vector((1, 0, 0)))
        fore.matrix = Matrix.Translation(fh) @ bend @ Matrix.Translation(-fh) @ fore.matrix
        bpy.context.view_layer.update()


def clear_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)


def make_human(presentation, macro_over=None, targets=None, with_parts=True):
    """A fitted, rigged, posed human. `targets` = {target name: weight}. Returns {part: object}."""
    clear_scene()
    body = HumanService.create_human(macro_detail_dict=macro(presentation, macro_over))
    for name, w in (targets or {}).items():
        path = TargetService.target_full_path(name)
        if not path:
            raise SystemExit(f"target not found: {name}")
        TargetService.load_target(body, path, weight=w)
    rig = HumanService.add_builtin_rig(body, "default")
    objs = {"body": body}
    if with_parts:
        for part, (subdir, name) in PARTS.items():
            objs[part] = HumanService.add_mhclo_asset(
                find_mhclo(subdir, name), body, asset_type=part.capitalize(), subdiv_levels=0, set_up_rigging=True)
        for style, name in HAIR.items():
            objs[f"hair_{style}"] = HumanService.add_mhclo_asset(
                find_mhclo("hair", name), body, asset_type="Hair", subdiv_levels=0, set_up_rigging=True)
    pose_arms(rig)
    global LAST_RIG
    LAST_RIG = rig
    return objs


LAST_RIG = None


def coords_of(obj):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = obj.evaluated_get(dg)
    mesh = ev.to_mesh()
    out = [tuple(v.co) for v in mesh.vertices]
    ev.to_mesh_clear()
    return out


def snapshot(objs):
    return {k: coords_of(o) for k, o in objs.items()}


ARM_KEYS = ("arm", "hand", "wrist", "finger", "thumb", "index", "middle", "ring", "pinky", "metacarpal", "clavicle", "shoulder")


def torso_mask(obj):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = obj.evaluated_get(dg)
    mesh = ev.to_mesh(preserve_all_data_layers=True, depsgraph=dg)
    arm_groups = {g.index for g in obj.vertex_groups if any(k in g.name.lower() for k in ARM_KEYS)}
    out = [max(0.0, 1.0 - 2.0 * sum(g.weight for g in v.groups if g.group in arm_groups)) for v in mesh.vertices]
    ev.to_mesh_clear()
    return out


# Per-vertex body part (by dominant rig bone group) and position along the part, used by the app to
# cut garments: sleeves, hems and cuffs land in the same place on every body.
PART_IDS = {"torso": 0, "neck": 1, "head": 2, "upperarm": 3, "lowerarm": 4, "hand": 5, "upperleg": 6, "lowerleg": 7, "foot": 8}
HEAD_BONES = ("head", "jaw", "eye", "oculi", "orbicularis", "oris", "levator", "risorius", "temporalis", "tongue", "special")


def bone_category(name):
    n = name.lower()
    if n.startswith(HEAD_BONES):
        return "head"
    for prefix, cat in (("neck", "neck"), ("upperarm", "upperarm"), ("lowerarm", "lowerarm"), ("wrist", "hand"),
                        ("metacarpal", "hand"), ("finger", "hand"), ("upperleg", "upperleg"), ("lowerleg", "lowerleg"),
                        ("foot", "foot"), ("toe", "foot")):
        if n.startswith(prefix):
            return cat
    return "torso"


def part_attributes(obj, rig):
    from mathutils import Vector
    dg = bpy.context.evaluated_depsgraph_get()
    ev = obj.evaluated_get(dg)
    mesh = ev.to_mesh(preserve_all_data_layers=True, depsgraph=dg)
    bones = set(rig.pose.bones.keys())
    cat_of = {g.index: bone_category(g.name) for g in obj.vertex_groups if g.name in bones}
    W = rig.matrix_world
    head = lambda b: W @ rig.pose.bones[b].head
    tail = lambda b: W @ rig.pose.bones[b].tail
    top = max(v.co.z for v in mesh.vertices)
    hip_z = (head("upperleg01.L").z + head("upperleg01.R").z) / 2
    neck_z = head("neck01").z
    head_z = head("head").z

    def chain(side, kind):
        if kind == "arm":
            a, b, c = head(f"upperarm01.{side}"), head(f"lowerarm01.{side}"), head(f"wrist.{side}")
            return [a, b, c, c + (c - b) * 0.45]
        a, b, c = head(f"upperleg01.{side}"), head(f"lowerleg01.{side}"), head(f"foot.{side}")
        return [a, b, c, tail(f"foot.{side}")]

    chains = {(s, k): chain(s, k) for s in ("L", "R") for k in ("arm", "leg")}
    side_x = {s: head(f"upperarm01.{s}").x for s in ("L", "R")}

    def along(pts, p):
        best, best_t = None, 0.0
        for i in range(len(pts) - 1):
            a, b = pts[i], pts[i + 1]
            ab = b - a
            k = max(0.0, min(1.0, (p - a).dot(ab) / max(ab.length_squared, 1e-9)))
            d = (a + ab * k - p).length
            if best is None or d < best:
                best, best_t = d, i + k
        return best_t

    parts, ts = [], []
    for v in mesh.vertices:
        sums = {}
        for g in v.groups:
            c = cat_of.get(g.group)
            if c:
                sums[c] = sums.get(c, 0.0) + g.weight
        cat = max(sums, key=sums.get) if sums else "torso"
        p = Vector(v.co)
        if cat == "torso":
            t = (p.z - hip_z) / (neck_z - hip_z)
        elif cat == "neck":
            t = (p.z - neck_z) / max(head_z - neck_z, 1e-6)
        elif cat == "head":
            t = (p.z - head_z) / max(top - head_z, 1e-6)
        else:
            side = "L" if (p.x >= 0) == (side_x["L"] >= 0) else "R"
            kind = "arm" if cat in ("upperarm", "lowerarm", "hand") else "leg"
            t = along(chains[(side, kind)], p)
        parts.append(float(PART_IDS[cat]))
        ts.append(float(t))
    ev.to_mesh_clear()
    return parts, ts


def stature(coords):
    zs = [c[2] for c in coords]
    return max(zs) - min(zs)


def main():
    ensure_assets()
    keys = {}  # key name -> {part: absolute coords}; only parts listed get the key
    statures = {}

    bases = {}
    for p in PRESENTATIONS:
        bases[p] = snapshot(make_human(p))
        statures[p] = round(stature(bases[p]["body"]), 4)
        print("base", p, statures[p])
    person = bases[BASIS]

    def relative(p, variant):
        # person + (variant - base(p)), per vertex
        out = {}
        for part, v in variant.items():
            b, ref = bases[p][part], person[part]
            out[part] = [(r[0] + a[0] - c[0], r[1] + a[1] - c[1], r[2] + a[2] - c[2]) for r, a, c in zip(ref, v, b)]
        return out

    for p in PRESENTATIONS:
        if p != BASIS:
            keys[f"p:{p}"] = bases[p]
    for p in PRESENTATIONS:
        for axis, macro_name in MACRO_AXES.items():
            if axis == "bust" and p not in BUST_FOR:
                continue
            for sign, value in (("+", 1.0), ("-", 0.0)):
                with_parts = axis == "fat"  # face fat moves eyes and hair; muscle and bust don't
                snap = snapshot(make_human(p, {macro_name: value}, with_parts=with_parts))
                keys[f"{p}:{axis}{sign}"] = relative(p, snap)
                print("macro", p, axis, sign)
    for axis, targets in LOCAL_AXES.items():
        for sign, suffix in (("+", "incr"), ("-", "decr")):
            snap = snapshot(make_human(BASIS, targets={f"{t}-{suffix}": 1.0 for t in targets}, with_parts=False))
            keys[f"{axis}{sign}"] = {"body": snap["body"]}
            print("local", axis, sign)

    # Final scene: the person basis, baked, with shape keys.
    objs = make_human(BASIS)
    mask = torso_mask(objs["body"])
    parts, ts = part_attributes(objs["body"], LAST_RIG)
    dg = bpy.context.evaluated_depsgraph_get()
    baked = []
    for part, obj in objs.items():
        mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(dg))
        new = bpy.data.objects.new(part, mesh)
        new.matrix_world = obj.matrix_world.copy()
        bpy.context.scene.collection.objects.link(new)
        new.vertex_groups.clear()
        n = len(mesh.vertices)
        new.shape_key_add(name="Basis", from_mix=False)
        for key, per_part in keys.items():
            co = per_part.get(part)
            if co is None:
                continue
            if len(co) != n:
                raise SystemExit(f"topology mismatch for {part} {key}: {len(co)} vs {n}")
            sk = new.shape_key_add(name=key, from_mix=False)
            sk.data.foreach_set("co", [c for xyz in co for c in xyz])
        if part == "body":
            col = mesh.color_attributes.new("base_layer", "FLOAT_COLOR", "POINT")
            for i, r in enumerate(mask):
                col.data[i].color = (r, r, r, 1.0)
            mesh.color_attributes.active_color = col
            a = mesh.attributes.new("_part", "FLOAT", "POINT")
            a.data.foreach_set("value", parts)
            b = mesh.attributes.new("_t", "FLOAT", "POINT")
            b.data.foreach_set("value", ts)
        baked.append(new)

    tex_dir = os.path.join(os.path.dirname(OUT), "textures")
    os.makedirs(tex_dir, exist_ok=True)
    for f in os.listdir(tex_dir):
        os.remove(os.path.join(tex_dir, f))
    textures = {}
    for o in baked:
        src = objs.get(o.name)
        mat = src.active_material if src is not None else None
        if o.name == "body" or not mat or not mat.node_tree:
            continue
        imgs = [nd.image for nd in mat.node_tree.nodes if nd.type == "TEX_IMAGE" and nd.image]
        diffuse = next((i for i in imgs if "normal" not in i.name.lower() and "bump" not in i.name.lower()), None)
        if diffuse is None:
            continue
        img = diffuse.copy()
        w, h = img.size
        if max(w, h) > 512:
            k = 512 / max(w, h)
            img.scale(max(1, int(w * k)), max(1, int(h * k)))
        path = os.path.join(tex_dir, f"{o.name}.png")
        img.filepath_raw = path
        img.file_format = "PNG"
        img.save()
        textures[o.name] = f"textures/{o.name}.png"

    for o in list(bpy.data.objects):
        if o not in baked:
            bpy.data.objects.remove(o, do_unlink=True)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in baked:
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=OUT, export_format="GLB", use_selection=True, export_apply=False,
        export_morph=True, export_morph_normal=False, export_skins=False, export_animations=False,
        export_vertex_color="ACTIVE", export_attributes=True, export_materials="NONE", export_yup=True)
    meta = {
        "basis": BASIS,
        "stature": statures,
        "macroAxes": list(MACRO_AXES),
        "bustFor": list(BUST_FOR),
        "localAxes": list(LOCAL_AXES),
        "parts": PART_IDS,
        "hair": HAIR,
        "textures": textures,
        "keys": list(keys),
        "source": "MakeHuman (CC0) via MPFB",
    }
    with open(os.path.splitext(OUT)[0] + ".json", "w") as f:
        json.dump(meta, f, indent=2)
    print("wrote", OUT, os.path.getsize(OUT), "bytes;", len(keys), "morph targets")


if __name__ == "__main__":
    main()
