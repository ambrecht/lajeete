# Project schema v1

The canonical strict Zod schema in src/domain/project.ts defines the current format. `parseProject` rejects unknown version, unknown properties, invalid IDs, duplicate identifiers, wrong asset type/reference, non-finite/out-of-bounds durations and invalid transition duration. Project IDs and scene IDs are stable; assets use local bundled URL only in this milestone.

- `schemaVersion: 1`, id, title, aspectRatio (`4:3|16:9|3:2|1:1`), nominal fps (`24|25|30`).
- Assets: id/type photograph|audio, local src, label, provenance enum and optional alt.
- Scenes: id/type photograph|black|title, title, duration, outgoing transition, caption. Photograph requires assetId and optional fromScale/toScale (1–1.3). Title requires text.
- An optional project-wide guide track uses validated audio assetId + volume 0–1.
- Durations and timeline positions are finite **seconds**, not frame counts. FPS metadata is nominal; continuous visual interpolation is intentional at this stage.
- Dissolve overlaps adjacent intervals; no triple overlaps. Cut duration exactly zero. Last scene cannot dissolve into absent scene.
- The API is read-only bundled v1; migration/import of user files is intentionally unavailable. Extend through schema versions and explicit conversion, not mutation.
- Future 3D coordinates: right-handed Y-up, -Z camera view, declared physical unit/meter scale. Not used yet.

## Additive GENESIS 2 camera contract

Photograph scenes optionally store `camera` as strict `schemaVersion:1, space:"image-2d", duration, keyframes`. Existing project schema version remains 1 because prior data remains valid unchanged. The optional legacy `motion` is mutually exclusive with camera; duration must match scene; world-3d programs are validated separately but explicitly rejected in ordinary photograph scenes. Keyframe sample example:

```json
{
  "schemaVersion": 1,
  "space": "image-2d",
  "duration": 7,
  "keyframes": [
    {"time":0,"pose":{"centerX":0.5,"centerY":0.5,"scale":1},"easing":"smooth"},
    {"time":7,"pose":{"centerX":0.5,"centerY":0.5,"scale":1.07},"easing":"linear"}
  ]
}
```

See CAMERA_ENGINE for complete coordinate and capability rules. Camera Lab exports this standalone JSON; full project import/export remains future.

## GENESIS 3.1 additive mixed-scene contract

`multiplane` scene type with `spatial: {schemaVersion:1, recipe:"chair-planes-v1", backgroundAssetId, foregroundAssetId, fallbackAssetId}` and a validated world-3d camera program. The exact bundled background/foreground paths require asset type spatial-layer; exact original chair fallback is photograph. Recipe requires 4:3, matching camera duration, world pose bounded to authored x ±0.12m, y=0 z=5, identity orientation, 54mm lens/36mm sensor and neutral focus. No generalized or untrusted asset/recipe imports. Existing v1 photo scenes remain valid; earlier readers that do not know the additive scene type cannot render the new study. See HYBRID_TIMELINE.

Studio local project metadata is intentionally a separate versioned schema. V1 photograph editing, V2 optional authored two-plane recipe, V3 optional scene sound recipe and bounded original audio pool. Strict migration from V1/V2 in memory, no automatic write; atomic exact ArrayBuffer envelope v2 and stored ZIP container v1 unchanged. See [STUDIO_SCENE_AUDIO](STUDIO_SCENE_AUDIO.md).
