#!/usr/bin/env python3
"""Authored illustrative 16-bit depth field. No inference, ML, or external data."""
from pathlib import Path
import json,hashlib
import numpy as np
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/"public/demo/depth";OUT.mkdir(exist_ok=True)
source=ROOT/"public/demo/images/09-chair.jpg"
mask=ROOT/"public/demo/spatial/chair-mask.png"
original=Image.open(source);assert original.size==(960,720)
alpha=np.asarray(Image.open(mask).convert("L"))
assert alpha.shape==(720,960)
w,h=240,180
xs=np.rint(np.linspace(0,959,w)).astype(int)
ys=np.rint(np.linspace(0,719,h)).astype(int)
grid_x,grid_y=np.meshgrid(xs,ys)
chair=alpha[grid_y,grid_x]>=128
# Hand-authored geometric hypothesis: planar wall 5m; floor smoothly approaches
# the calibration eye below y=585. Chair's visible silhouette gets a shallower
# illustrative positive depth gradient. None of these distances were measured.
floor_fraction=np.clip((grid_y-585)/(719-585),0.,1.)
floor_depth=5000-1400*floor_fraction
chair_depth=3200+180*np.clip((grid_y-325)/(632-325),0.,1.)
depth=np.rint(np.where(chair,chair_depth,floor_depth)).astype("<u2")
raw=OUT/"chair-authored-depth.u16"
raw.write_bytes(depth.tobytes(order="C"))
# 8-bit visualization only, white near / black far. Raw little endian mm above
# remains the actual renderer input, with no quantization through image decode.
gray=np.rint(np.clip((5000-depth.astype(float))/(5000-3000),0.,1.)*255).astype(np.uint8)
Image.fromarray(gray).save(OUT/"chair-depth-preview.png",optimize=True)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
meta={
 "schemaVersion":1,"kind":"AUTHORED_SYNTHETIC_DEPTH_NOT_INFERRED","source":"../images/09-chair.jpg","sourceSha256":sha(source),
 "manualMask":"../spatial/chair-mask.png","manualMaskSha256":sha(mask),"sourceDimensions":[960,720],
 "gridDimensions":[w,h],"encoding":"uint16 little-endian row-major top-left origin","unit":"illustrative millimetres",
 "depthRangeMm":[int(depth.min()),int(depth.max())],"gridBytes":raw.stat().st_size,"gridSha256":sha(raw),
 "preview":"chair-depth-preview.png","previewSha256":sha(OUT/"chair-depth-preview.png"),
 "previewMapping":"8-bit white near 3000mm, black far 5000mm; preview is not depth input",
 "sampling":"Uniform grid including source edges, nearest sample to authored original manual alpha threshold >=128",
 "authoredRecipe":{"wallMm":5000,"floorGradientStartsAtSourceY":585,"floorBottomMm":3600,"chairDepthTopMm":3200,"chairDepthBottomMm":3380,"chairDepthInterpolationY":[325,632],"triangleDepthJumpLimitMm":350},
 "limitations":"Fabricated illustrative depth field based on one original generated photograph and prior manually traced mask; NOT AI inference, photogrammetry, measured room geometry or recovered hidden detail. Discontinuity triangles intentionally omitted. Prepared fill is separate optional synthetic layer."
}
(OUT/"PROVENANCE.json").write_text(json.dumps(meta,indent=2)+"\n")
print(meta["gridDimensions"],meta["depthRangeMm"],meta["gridBytes"],meta["gridSha256"])
