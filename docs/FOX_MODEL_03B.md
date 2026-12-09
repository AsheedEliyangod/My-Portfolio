# Fox Adventure 03B-1: hero fox asset candidate

## Baseline and scope
Input 03A and Visual 02, using the user's uploaded archive plus the three previously delivered patches. The latest user screenshot shows the updated controls and environment in a live local preview; the Windows build and full device input test were not supplied. This is a source candidate, not a deployment. The active route remains `/explore/`.

The connected AE Studio Blender Bridge v0.6.0 was ready, but its inbox was empty. No new externally sourced quadruped was available. Instead of claiming a new photorealistic fox or re-rigging a proxy, this first asset milestone refines the existing licensed Khronos fox directly in a separate GLB. The remote Blender jobs were left unchanged. Environment model replacement is deferred to the next asset milestone.

## Asset changes
- Original model: 576 triangles, 1,728 non-indexed corners, 162,852-byte GLB. Derivative: 9,216 triangles, 5,162 indexed vertices, 1,110,824-byte GLB. Two controlled subdivision passes round the body and tail; original face and paw regions constrained to preserve procedural eye/nose positioning and foot anchors.
- Embedded 1024 x 1024 coat colour and tangent-space micro-fur normal maps, authored procedurally from the original UV layout and coat markings. No new external assets, paid dependencies or subscriptions. This is still a stylized/semi-realistic derivative, not true groomed fur or a new anatomically realistic model.
- Original skeleton (24 joints), bind transforms, animation channels and buffers (Survey, Walk and Run) unchanged. New skin weights are interpolated on subdivided edges and normalized to four influences. Head shape and existing eye/ear/nose overlays are retained.
- `src/fox/Fox.jsx` uses `foxAssetPath()` to select the new model. `/explore/?classicFox=1` selects the original without changing settings or world data.
- Vite explicitly emits both models because the project sets `copyPublicDir: false`. `public/woodland/CREDITS.txt` retains the original credits and identifies the derivative under CC BY 4.0. Optional regeneration script `scripts/refine-fox-model.py` uses Python with NumPy, SciPy and Pillow, not needed for normal runtime or build.

## Validation
- 35 existing plus 7 new Node tests passed. Tests check GLB bounds and buffer lengths, unchanged original rig and clips, normalized skin weights, valid indices and nondegenerate triangles, normals and UVs, presence of both texture channels, original paw anchors, model selection and Vite asset list.
- CPU GLB skinning review: 33 samples per animation, 99 total. Largest displacement at corresponding original paw anchor vertices approximately 6.2e-6 in asset units (9.2e-8 in world units). Largest per-axis animated bounding extent difference 1.491 asset units (0.0221 world units). These checks compare original anchor vertices, not physical foot sliding or exact terrain contact in the browser. All sampled positions finite.
- Software-rasterized comparison of Survey and Run inspected. It shows the actual refined mesh and albedo; excludes the game's face overlays and normal-map lighting. Original stylized anatomy, ear shapes and limb/marking edges remain visible. This is not a browser screenshot or evidence of photorealistic quality.
- No full Vite production build, WebGL material compilation, mobile device playtest or GPU performance benchmark in this sandbox. Verify in the user's local browser at the same graphics quality and camera distance. Compare with classic fox, walk/sprint/jump/pounce, inspect eyes/ears/paws and check diagnostic FPS. Keep original if visual or deformation issues arise.

## Rollback and next gate
Keep the original GLB; use `?classicFox=1` for instant visual comparison. The patch can be reversed with `git apply -R --check --ignore-space-change` followed by `git apply -R --ignore-space-change` on an otherwise matching candidate (not if later edits overlap). No live deploy. Next asset milestone: source or create genuinely more realistic tree and building meshes with verified rights and collision bounds; approve a hero tree before broad replacement. A truly realistic new fox requires a suitable quadruped source with compatible rig/animations or validated retargeting.
