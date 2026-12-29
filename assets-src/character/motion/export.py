"""Blender 백그라운드 프로세스에서 편집용 원본의 각 얼굴 조합을 임시 폴더로 내보낸다."""

import json
import sys
from pathlib import Path

import bpy

assert bpy.app.background
out = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
out.mkdir(parents=True, exist_ok=True)
scene = bpy.context.scene
assert scene.render.fps == 24 and scene.render.fps_base == 1
markers = sorted(scene.timeline_markers, key=lambda marker: marker.frame)
assert markers[0].frame == scene.frame_start == 1
ranges = {}
for i, marker in enumerate(markers):
    end = markers[i + 1].frame - 1 if i + 1 < len(markers) else scene.frame_end
    assert marker.name not in ranges and end > marker.frame
    ranges[marker.name] = [marker.frame, end]
(out / "ranges.json").write_text(json.dumps(ranges), encoding="utf-8")

# 옷에 가린 면은 이 프로세스에만 반영한다. Blender 원본의 마스크는 유지한다.
scene.frame_set(1)
body = bpy.data.objects["FigureBase"]
bpy.context.view_layer.objects.active = body
for modifier in list(body.modifiers):
    if modifier.type == "MASK":
        bpy.ops.object.modifier_apply(modifier=modifier.name)

for label in "ABC":
    for layer in bpy.context.view_layer.layer_collection.children:
        if layer.name.startswith("Face - ") and "common" not in layer.name:
            layer.exclude = not layer.name.startswith(f"Face - {label}_")
    bpy.context.view_layer.update()
    bpy.ops.export_scene.gltf(
        filepath=str(out / f"{label}.glb"),
        use_visible=True,
        export_vertex_color="ACTIVE",
        export_all_vertex_colors=False,
        export_apply=False,
        export_morph_normal=False,
        export_animation_mode="ACTIVE_ACTIONS",
        export_force_sampling=True,
        export_animations=True,
        export_skins=True,
    )
