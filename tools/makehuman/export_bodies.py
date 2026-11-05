"""
Export the app's realistic human bodies from MakeHuman (MPFB in Blender) as ONE GLB with morph targets.

  blender --background --python tools/makehuman/export_bodies.py -- <out.glb> <system_assets.zip>

Every MakeHuman body shares one topology, so each presentation x build becomes a morph target
(shape key) on the same mesh. The app blends between them: accurate shapes, smooth transitions,
one small file. Eyes, eyebrows, eyelashes and the four hairstyles are fitted to every body by
MPFB and get the same morph targets, so they follow the head exactly.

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
from bl_ext.user_default.mpfb.services import AssetService, HumanService, LocationService, ObjectService  # noqa: E402

# --------------------------------------------------------------------------- body options
# MakeHuman macros are 0..1. gender: 0 = female, 1 = male. weight/muscle 0.5 = average.
PRESENTATIONS = {"woman": 0.0, "man": 1.0, "person": 0.5}
BUILDS = {
    "slim": {"weight": 0.28, "muscle": 0.42, "proportions": 0.55},
    "average": {"weight": 0.5, "muscle": 0.5, "proportions": 0.5},
    "curvy": {"weight": 0.72, "muscle": 0.42, "proportions": 0.5, "cupsize": 0.68},
    "broad": {"weight": 0.62, "muscle": 0.82, "proportions": 0.5},
}
BASE_COMBO = ("person", "average")

PARTS = {
    "eyes": ("eyes", "high-poly"),
    "eyebrows": ("eyebrows", "eyebrow001"),
    "eyelashes": ("eyelashes", "eyelashes01"),
}
# App hairstyle id -> MakeHuman system-asset hair.
HAIR = {"crop": "short02", "wavy": "bob02", "long": "long01", "curly": "afro01"}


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
    print("installed system assets into", target)


def find_mhclo(subdir, name):
    for path in AssetService.list_mhclo_assets(subdir):
        if os.path.splitext(os.path.basename(str(path)))[0] == name:
            return str(path)
    raise SystemExit(f"asset not found: {subdir}/{name}")


def macro(presentation, build):
    m = {"gender": PRESENTATIONS[presentation], "age": 0.5, "muscle": 0.5, "weight": 0.5,
         "proportions": 0.5, "height": 0.5, "cupsize": 0.5, "firmness": 0.5,
         "race": {"asian": 1 / 3, "caucasian": 1 / 3, "african": 1 / 3}}
    m.update(BUILDS[build])
    if presentation == "man":
        m["cupsize"] = 0.5  # bust size is a female macro; keep men neutral
    return m


def evaluated_coords(obj):
    depsgraph = bpy.context.evaluated_depsgraph_get()
    ev = obj.evaluated_get(depsgraph)
    mesh = ev.to_mesh()
    coords = [tuple(v.co) for v in mesh.vertices]
    ev.to_mesh_clear()
    return coords


# Relaxed standing pose: upper arms rotate from MakeHuman's A-pose to hang down, slightly out
# from the body, and a little forward. Computed from each arm's rest direction, so every build
# ends up in the same pose.
ARM_DOWN = {"L": (0.13, 0.05, -1.0), "R": (-0.13, 0.05, -1.0)}  # armature space (z up, -y front)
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
        if axis.length < 1e-6:
            continue
        rot = Matrix.Rotation(cur.angle(tgt), 4, axis.normalized())
        pb.matrix = Matrix.Translation(head) @ rot @ Matrix.Translation(-head) @ pb.matrix
        bpy.context.view_layer.update()
        fore = rig.pose.bones[f"lowerarm01.{side}"]
        fh = fore.head.copy()
        bend = Matrix.Rotation(-math.radians(FOREARM_BEND_DEG), 4, Vector((1, 0, 0)))
        fore.matrix = Matrix.Translation(fh) @ bend @ Matrix.Translation(-fh) @ fore.matrix
        bpy.context.view_layer.update()


def build_combo(presentation, build):
    """Creates one fitted, rigged and posed human; returns ({part: object}, rig)."""
    basemesh = HumanService.create_human(macro_detail_dict=macro(presentation, build))
    rig = HumanService.add_builtin_rig(basemesh, "default")
    objs = {"body": basemesh}
    for part, (subdir, name) in PARTS.items():
        objs[part] = HumanService.add_mhclo_asset(
            find_mhclo(subdir, name), basemesh, asset_type=part.capitalize(), subdiv_levels=0,
            set_up_rigging=True)
    for style, name in HAIR.items():
        objs[f"hair_{style}"] = HumanService.add_mhclo_asset(
            find_mhclo("hair", name), basemesh, asset_type="Hair", subdiv_levels=0, set_up_rigging=True)
    pose_arms(rig)
    return objs, rig


# Base layer mask (worn on the body builder screen). The hem lines are drawn by the app's shader
# from height, so they stay crisp; this mask only marks where fabric may go: 1 on the torso and
# legs, 0 on arms and hands (by rig weight), so hands resting at hip height stay bare.
ARM_KEYS = ("arm", "hand", "wrist", "finger", "thumb", "index", "middle", "ring", "pinky", "metacarpal", "clavicle", "shoulder")


def base_layer_mask(obj):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = obj.evaluated_get(dg)
    mesh = ev.to_mesh(preserve_all_data_layers=True, depsgraph=dg)
    arm_groups = {g.index for g in obj.vertex_groups if any(k in g.name.lower() for k in ARM_KEYS)}
    out = []
    for v in mesh.vertices:
        arm = sum(g.weight for g in v.groups if g.group in arm_groups)
        out.append(max(0.0, 1.0 - arm * 2.0))
    ev.to_mesh_clear()
    return out


def stature(coords):
    zs = [c[2] for c in coords]
    return max(zs) - min(zs)


def clear_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)


def main():
    ensure_assets()
    combos = [(p, b) for p in PRESENTATIONS for b in BUILDS]
    coords = {}
    for p, b in combos:
        clear_scene()
        objs, _rig = build_combo(p, b)
        coords[(p, b)] = {k: evaluated_coords(o) for k, o in objs.items()}
        print(f"fitted {p}/{b}: " + ", ".join(f"{k}={len(v)}" for k, v in coords[(p, b)].items()))

    # Base objects (person/average), baked: modifiers applied, then one shape key per combo.
    clear_scene()
    objs, _rig = build_combo(*BASE_COMBO)
    mask = base_layer_mask(objs["body"])
    depsgraph = bpy.context.evaluated_depsgraph_get()
    baked = []
    for part, obj in objs.items():
        mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(depsgraph))
        new = bpy.data.objects.new(part, mesh)
        new.matrix_world = obj.matrix_world.copy()
        bpy.context.scene.collection.objects.link(new)
        new.vertex_groups.clear()
        if part == "body":
            col = mesh.color_attributes.new("base_layer", "FLOAT_COLOR", "POINT")
            for i, r in enumerate(mask):
                col.data[i].color = (r, r, r, 1.0)
            mesh.color_attributes.active_color = col
        n = len(mesh.vertices)
        new.shape_key_add(name="Basis", from_mix=False)
        for p, b in combos:
            co = coords[(p, b)][part]
            if len(co) != n:
                raise SystemExit(f"topology mismatch for {part} {p}/{b}: {len(co)} vs {n}")
            key = new.shape_key_add(name=f"{p}_{b}", from_mix=False)
            for i, c in enumerate(co):
                key.data[i].co = c
        baked.append(new)
    for o in list(bpy.data.objects):
        if o not in baked:
            bpy.data.objects.remove(o, do_unlink=True)

    # Textures go next to the model as plain PNGs (React Native can't decode images inside a GLB;
    # expo-gl uploads PNG files directly). Phone-sized: 512 px.
    tex_dir = os.path.join(os.path.dirname(OUT), "textures")
    os.makedirs(tex_dir, exist_ok=True)
    textures = {}
    for o in baked:
        if o.name == "body" or not o.active_material or not o.active_material.node_tree:
            continue
        imgs = [n.image for n in o.active_material.node_tree.nodes if n.type == "TEX_IMAGE" and n.image]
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
        print("texture", o.name, "<-", diffuse.name, img.size[0], "x", img.size[1])

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in baked:
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=OUT, export_format="GLB", use_selection=True, export_apply=False,
        export_morph=True, export_morph_normal=False, export_skins=False, export_animations=False,
        export_vertex_color="ACTIVE",
        export_materials="NONE", export_yup=True)
    meta = {"morphs": [f"{p}_{b}" for p, b in combos], "parts": [o.name for o in baked],
            "stature": {f"{p}_{b}": round(stature(coords[(p, b)]["body"]), 4) for p, b in combos},
            "textures": textures, "hair": HAIR, "builds": BUILDS, "presentations": PRESENTATIONS, "source": "MakeHuman (CC0) via MPFB"}
    with open(os.path.splitext(OUT)[0] + ".json", "w") as f:
        json.dump(meta, f, indent=2)
    print("wrote", OUT, os.path.getsize(OUT), "bytes")


main()
