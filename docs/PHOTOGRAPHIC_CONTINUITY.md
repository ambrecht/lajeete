# GENESIS 7 — The Empty Ballroom (photographic continuity)
Owner resumed the public Studio at 21:15 MEZ on 1 January 2027, after GENESIS 6. Baseline public commit 037bda912d8e8e8235ef3b0c1ceac548df11cdb4; docs continuation bbaf67b5ce23b3c801f92c2776d5607dd3d6f1ee.

## The editorial experiment
The question is whether a sense of moving through space can emerge from a succession of different photographs without moving a single pixel within a still. The existing 82-second film, 60-second A/B/C comparison, optical darkroom and Studio are preserved. A new silent 30-second work `/cinema/continuity/` is the primary entry, with two versions sharing **exactly the same shot times**, transitions, single deterministic transport and common optical look. There is no new soundtrack; silence makes the distinction easier to judge.

| Time | Setting | A: single negative | B: separate views |
| --- | --- | --- | --- |
| 0–7 | Arrival / wide | Original anchor | Original anchor |
| 7–12 | Window axis / lower | Timed digital crop | New lower and more forward camera viewpoint |
| 12–16 | Light on floor / detail | Fixed crop | New low near-floor exposure |
| 16–23 | Threshold / near | Timed digital crop | New close oblique doorway exposure |
| 22–30 | Return / wide | Original anchor | Original anchor, intentionally repeated |
The 22–23 second dissolve is shared; soft exposure curve from GENESIS 6 remains optional. There are five settings drawn from four separate negatives; B deliberately has no per-shot camera program. A has two bounded hold–move–hold programs and one explicit fixed reframing. Use A with motion ON for the intended comparison. Moving through a place in B is an editorial inference from distinct views, not a decoded 3D camera flight or real footage.

## Art direction and asset provenance
Anchor: existing original synthetic ballroom `public/demo/images/03-ballroom.jpg`. Three original, independently generated, reference-conditioned image variants were created for this milestone. They are **not physically separate photographs of a real room**, and no geometric consistency or recovered unseen scene is proven. Distinguish the generated camera positions, lower axis/foreground floor, near-floor light and doorway/near perspective. All are 4:3, 1448×1086, match monochrome photographic language, empty hall, arched window mullions, peeling pilasters, worn parquet and soft daylight. Visual review found architectural ornament and exact surface marks vary slightly (normal generative drift). No hidden fill, real reconstruction, claims of camera calibration or source film media. No paid inference or service embedded in product.

Generation originals retained separately; public web assets are JPEG delivery derivatives at quality 92, no crop or resize, as detailed in `public/demo/continuity/PROVENANCE.json` with SHA256 of both PNG sources and delivery bytes. No dependency or remote asset fetch. New assets total 1,134,632 bytes; four source negatives including the original anchor. Each thumbnail previews the actual source frame (A repeats the same source; B shows distinct sources). The timeline remains seekable with clickable shot buttons, and the optical darkroom works equally across the edits. Reduced motion does not prevent B's ordinary editorial cuts. Silent player intentionally has no irrelevant sound or caption controls. The app preserves author-local storage and does not send local images to any service.

## Verification
Unit checks compare the complete edit starts/ends, project duration, exact provenance hashes, separate sources, static B poses at every sampled tenth of a second, moving A pose and dissolve boundaries. Browser checks cover actual loaded source bytes/dimensions, whole-frame poses and clickable contact sheet, genuine transport continuity and silent end/replay, repeated still screenshots, actual A movement, optical overlap and responsive mobile, missing media fallback. Tests run on mounted static export and anonymous release as well as ordinary cross-engine CI. Existing 60s comparison, original cinema and local Studio regression tests remain. Screenshots of both edits and the distinct views on desktop/mobile are captured within CI. Physical device and subjective owner acceptance remain separate.

## Next
Editable multi-keyframe Studio workflow and portable project import/export of more than two pose keys. A future study with real camera-position sequences should use owner-provided images; if a 3D reconstruction is needed, require licensed actual inputs and measured camera validation.
