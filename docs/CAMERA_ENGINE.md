# Camera engine — GENESIS 2.0

## Pure, versioned contracts

`src/domain/camera.ts` defines strict schemaVersion 1 camera programs, with discriminated space:
- `image-2d`: image-normalized centerX/centerY in [0,1] and digital scale in [1,2], with crop center constrained to [0.5/scale, 1−0.5/scale] in each axis. No exposed image edges for same-aspect sources. Keyframes can have different crops, ordered strictly in seconds, first at 0 and last at duration. A photograph scene's camera program duration must exactly equal scene duration.
- `world-3d`: mathematical data only; right-handed Y-up, -Z camera view, position in meters bounded ±1e6, normalized quaternion x/y/z/w (not Euler degrees), focalLengthMm, sensorWidthMm, focusDistanceM. No world renderer is implemented or exposed in normal photo cinema.

Both spaces allow 2–256 keyframes and finite program duration (≤600s). Easing is outgoing from keyframe: linear, smoothstep, quadratic ease-in/out, or hold. Binary locate bracketing keyframes; clamp times to endpoints. Image-pose interpolation is continuous (except hold) and safe because required edge margin 0.5/s is convex. World pose interpolates positions and lens/focus linearly; orientation uses normalized shortest-arc quaternion SLERP (near-identical fallback linear normalization). Horizontal FOV radians = 2 atan(sensorWidthMm / (2 focalLengthMm)). It is tested mathematically, **not rendered or claimed as spatial capability**.

## Implemented 2D adapters

`src/engine/camera.ts`: static, zoom in/out, crop travel left/right/up/down, Ken Burns and custom two-keyframe constructor. All are **image-plane cropping/scale**, never claimed as true dolly, optical focal length, tilt, orbit or parallax. CSS transform computes center-relative translation as (0.5−center)*scale and scale around center. The adapter assumes an image matching the frame aspect ratio; existing 960×720 demo assets are all 4:3 and use contain at baseline. Do not apply crop to arbitrary-aspect imported assets without proper mapping and tests.

Cinema reads `sceneCameraPose` from local scene time, independent of render and previous state. Static is default. Legacy v1 `motion:{fromScale,toScale}` still parses and preserves original smoothstep exactly; an explicit camera and legacy motion cannot coexist. The ballroom fixture now uses the new camera program with the **same 1.00→1.07 smoothstep** as GENESIS 1. Reduced motion returns static pose; manual reader remains still. All photographs/audio and original timeline cut/dissolve semantics unchanged.

## Camera Lab

`/camera-lab`: same original synthetic ballroom photograph, a static reference beside an actual cropped comparison. Default static; preset, duration, easing, play/pause, seek, restart, editable start/end scale and crop centers, numerical pose, and native JSON export. Browser user can freely compare without changing the Cinema project (no persistent edits yet). Reduced-motion preference disables visible camera movement but preserves numerical program and export. Multiplane, depth, Spark, video comparison are clearly planned, not fake. Real 3D adapter and GPU/media fallback are next work only after new approval / cycle.

## Limits

No renderer supports world-3d camera yet; no true dolly/truck/orbit, rack focus, lens distortion, optical zoom, camera target conversion, depth projection or Gaussian scene. Lab edits two keyframes even though schema supports more. No import/persistence or integration of custom lab export into Studio/Cinema yet. Future world adapter must define target/quaternion conversion, coordinate conventions and explicit capability checks. A camera program does not prove scene reconstruction.
