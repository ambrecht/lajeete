#!/usr/bin/env python3
"""Manually authored image-space mask and local deterministic synthetic fill.
Only the existing, original generated 09-chair.jpg is used. No ML or external service.
"""
from pathlib import Path
import hashlib,json
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage,sparse
from scipy.sparse.linalg import spsolve
import scipy,PIL

ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/"public/demo/images/09-chair.jpg"
OUT=ROOT/"public/demo/spatial"
OUT.mkdir(exist_ok=True)
original=Image.open(SOURCE).convert("L")
assert original.size==(960,720)
w,h=original.size
# Trace the chair's visible wood. Existing cast shadows remain in background.
POLYGONS=[
 [(801,325),(808,324),(810,328),(808,344),(798,396),(790,447),(789,483),(789,525),(792,558),(797,591),(802,618),(802,631),(793,632),(787,619),(781,593),(775,565),(770,537),(768,511),(770,480),(775,450),(781,416),(790,369),(798,334)],
 [(791,326),(796,327),(796,337),(790,369),(783,405),(776,441),(770,468),(763,468),(764,449),(770,417),(777,382),(784,347),(789,329)],
 [(644,462),(651,459),(677,460),(708,463),(744,463),(770,463),(776,465),(776,483),(768,491),(648,489),(640,484),(638,476),(638,469)],
 [(647,482),(662,483),(662,500),(660,529),(659,560),(657,592),(655,625),(652,632),(647,631),(646,622),(645,598),(645,559),(645,524),(646,500)],
 [(657,525),(769,526),(772,532),(657,533)],
 [(655,539),(771,540),(775,547),(655,546)],
 [(765,485),(772,485),(775,531),(779,567),(784,600),(786,613),(780,616),(773,590),(769,561),(765,531)],
]
SUB=4
mask_large=Image.new("L",(w*SUB,h*SUB));draw=ImageDraw.Draw(mask_large)
for poly in POLYGONS: draw.polygon([(x*SUB,y*SUB) for x,y in poly],fill=255)
mask=mask_large.resize((w,h),Image.Resampling.LANCZOS)
# One-pixel erosion reduces source-wall fringe from the manually generous trace.
alpha=ndimage.grey_erosion(np.asarray(mask),size=(3,3))
Image.fromarray(alpha).save(OUT/"chair-mask.png")
gray=np.asarray(original,dtype=np.float64)
# Remove the visible wood, including a slightly wider border than the compositing mask.
# The dominant background structures are horizontal (wall/baseboard/floor); interpolate
# across each row's masked runs so those boundaries remain continuous in the fill.
# This is an explicitly synthetic hand-preparation method, not recovered scene detail.
hole=ndimage.binary_dilation(np.asarray(mask)>8,iterations=3)
ys,xs=np.where(hole)
rng=np.random.default_rng(20261231)
row_fill=gray.copy()
for y in np.unique(ys):
    indices=np.flatnonzero(hole[y])
    runs=np.split(indices,np.flatnonzero(np.diff(indices)>1)+1)
    for run in runs:
        left,right=int(run[0])-1,int(run[-1])+1
        left_value=gray[y,max(0,left)]
        right_value=gray[y,min(w-1,right)]
        row_fill[y,run]=np.linspace(left_value,right_value,len(run)+2)[1:-1]
# Harmonic wall fill avoids hard horizontal streaks; blend to row-wise fill around the
# known baseboard/floor boundary. The explicit spatial transition is part of the manual recipe.
lookup=np.full((h,w),-1,dtype=np.int32);lookup[ys,xs]=np.arange(len(xs))
rows=[];cols=[];vals=[];rhs=np.zeros(len(xs))
for i,(y,x) in enumerate(zip(ys,xs)):
 rows.append(i);cols.append(i);vals.append(4.)
 for ny,nx in ((y-1,x),(y+1,x),(y,x-1),(y,x+1)):
  ny=int(np.clip(ny,0,h-1));nx=int(np.clip(nx,0,w-1))
  j=lookup[ny,nx]
  if j>=0: rows.append(i);cols.append(j);vals.append(-1.)
  else: rhs[i]+=gray[ny,nx]
laplace=sparse.csr_matrix((vals,(rows,cols)),shape=(len(xs),len(xs)))
harmonic=spsolve(laplace,rhs)
weight=np.clip((ys-565)/20,0.,1.);weight=weight*weight*(3-2*weight)
filled=gray.copy()
filled[ys,xs]=harmonic*(1-weight)+row_fill[ys,xs]*weight+rng.normal(0,.9,len(xs))
filled=np.clip(np.round(filled),0,255).astype(np.uint8)
# Preserve the source photo exactly outside the small masked fill prior to JPEG encode.
# 64 mirrored pixels around each edge prevent black edges on the narrow camera truck.
PAD=64
padded=np.pad(filled,PAD,mode="reflect")
Image.fromarray(padded).save(OUT/"chair-background-padded.png",optimize=True)
rgba=np.zeros((h,w,4),dtype=np.uint8)
colour_edge=ndimage.binary_dilation(alpha>0,iterations=2)
for k in range(3):rgba[:,:,k]=np.where(colour_edge,np.asarray(original),0)
rgba[:,:,3]=alpha
Image.fromarray(rgba).save(OUT/"chair-foreground.png",optimize=True)
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
files={}
for name in ("chair-mask.png","chair-background-padded.png","chair-foreground.png"):
 f=OUT/name
 with Image.open(f) as im: files[name]={"dimensions":list(im.size),"mode":im.mode,"bytes":f.stat().st_size,"sha256":digest(f)}
metadata={
 "schemaVersion":1,"source":"../images/09-chair.jpg","sourceSha256":digest(SOURCE),
 "sourceDimensions":[w,h],"sourceProvenance":"Original synthetic photograph generated for The House of Memory (see ../images/PROVENANCE.json). Not documentary.",
 "manualPolygons":POLYGONS,"maskSupersampling":SUB,"foregroundEdgeErosionPx":1,"backgroundFill":"Local discrete harmonic interpolation over the wall, smoothly blended into row-wise linear fill at authored y=565–585 to preserve baseboard/floor lines (manual mask dilated three pixels); deterministic small grain (seed 20261231); source unchanged outside masked region before padding; reflected 64px borders.",
 "syntheticFillPixelCount":int(hole.sum()),"paddingPx":PAD,"software":{"numpy":np.__version__,"scipy":scipy.__version__,"pillow":PIL.__version__},
 "limits":"Two planar layers only. Occluded background is synthetic fill, not a reconstruction; cast shadows remain baked in background; no scene depth estimate or novel-view fidelity claim.",
 "assets":files
}
(OUT/"PROVENANCE.json").write_text(json.dumps(metadata,indent=2)+"\n")
print(metadata["syntheticFillPixelCount"],files)
