#!/usr/bin/env python3
"""Deterministically author Gaussian samples from the existing generated still.
Not inference, photogrammetry, a measured room, or a method for recovering hidden surfaces.
Pillow only; IEEE754 float32 little-endian official 3DGS PLY field convention.
"""
from pathlib import Path
from PIL import Image
from math import sqrt,log
from collections import Counter
from hashlib import sha256
import struct,json
ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'public/demo/images/03-ballroom.jpg'
DEST=ROOT/'public/demo/splats'
W,H=192,144
FIELDS=('x','y','z','nx','ny','nz','f_dc_0','f_dc_1','f_dc_2','opacity','scale_0','scale_1','scale_2','rot_0','rot_1','rot_2','rot_3')
C0=0.28209479177387814
CAMERA_Z=5.0
# Manually selected inverse eye-distance functions. q is linear in source u/v
# for each plane, so X,Y,Z back-projections lie on a genuine planar surface.
Q_BACK=1/7.2
U_RIGHT=.51
V_FLOOR=.67
V_CEILING=.28
RIGHT_A=.074
FLOOR_B=.588
CEILING_C=.13
PILLAR_Q=1/2.4

def plane(u,v):
    if u < .143 + .005*v:return 'pillar'
    candidates={'back':Q_BACK,'right':Q_BACK+RIGHT_A*(u-U_RIGHT),'floor':Q_BACK+FLOOR_B*(v-V_FLOOR),'ceiling':Q_BACK+CEILING_C*(V_CEILING-v)}
    return max(candidates,key=candidates.get)

def q(plane,u,v):
    return {'pillar':PILLAR_Q,'back':Q_BACK,'right':Q_BACK+RIGHT_A*(u-U_RIGHT),'floor':Q_BACK+FLOOR_B*(v-V_FLOOR),'ceiling':Q_BACK+CEILING_C*(V_CEILING-v)}[plane]
def point(plane,u,v):
    d=1/q(plane,u,v)
    return ((u-.5)*d*.72,(.5-v)*d*.54,CAMERA_Z-d)
def sub(a,b):return tuple(x-y for x,y in zip(a,b))
def mul(a,k):return tuple(x*k for x in a)
def dot(a,b):return sum(x*y for x,y in zip(a,b))
def norm(a):return sqrt(dot(a,a))
def unit(a):return mul(a,1/norm(a))
def cross(a,b):return (a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])
def quaternion(x,y,z):
    # Rotation matrix columns = tangent x, tangent up, outward normal.
    a,b,c=x[0],y[0],z[0];d,e,f=x[1],y[1],z[1];g,h,i=x[2],y[2],z[2]
    tr=a+e+i
    if tr>0:
        s=sqrt(tr+1)*2;out=(.25*s,(h-f)/s,(c-g)/s,(d-b)/s)
    elif a>e and a>i:
        s=sqrt(1+a-e-i)*2;out=((h-f)/s,.25*s,(b+d)/s,(c+g)/s)
    elif e>i:
        s=sqrt(1+e-a-i)*2;out=((c-g)/s,(b+d)/s,.25*s,(f+h)/s)
    else:
        s=sqrt(1+i-a-e)*2;out=((d-b)/s,(c+g)/s,(f+h)/s,.25*s)
    return unit(out)
def rot_scale(p,u,v):
    dx=sub(point(p,u+.5/W,v),point(p,u-.5/W,v))
    dy=sub(point(p,u,v-.5/H),point(p,u,v+.5/H))
    xx=unit(dx);zz=unit(cross(xx,dy));yy=unit(cross(zz,xx))
    sx=norm(dx)*.80;sy=abs(dot(dy,yy))*.80;sz=min(sx,sy)*.24
    return zz,(log(sx),log(sy),log(sz)),quaternion(xx,yy,zz)
def digest(path):return sha256(path.read_bytes()).hexdigest()
DEST.mkdir(exist_ok=True,parents=True)
image=Image.open(SOURCE).convert('L');assert image.size==(960,720)
samples=image.resize((W,H),Image.Resampling.BOX);pixels=samples.load()
header=('ply\nformat binary_little_endian 1.0\ncomment PHOTOGRAPHIA MORTALIS authored synthetic ballroom Gaussian scene; not reconstruction\n'
        f'element vertex {W*H}\n'+''.join(f'property float {f}\n' for f in FIELDS)+'end_header\n').encode('ascii')
out=DEST/'ballroom-authored-gaussians.ply';counts=Counter();depths=[]
with out.open('wb') as f:
    f.write(header)
    for y in range(H):
        for x in range(W):
            u,v=(x+.5)/W,(y+.5)/H;p=plane(u,v);counts[p]+=1
            xyz=point(p,u,v);depths.append(CAMERA_Z-xyz[2]);normal,scale,rot=rot_scale(p,u,v)
            dc=(pixels[x,y]/255-.5)/C0
            f.write(struct.pack('<17f',*xyz,*normal,dc,dc,dc,log(.99/.01),*scale,*rot))
provenance={'schemaVersion':1,'kind':'AUTHORED_SYNTHETIC_GAUSSIANS_NOT_RECONSTRUCTION','source':'../images/03-ballroom.jpg','sourceSha256':digest(SOURCE),'sourceDimensions':[960,720],'sampleGrid':[W,H],'count':W*H,'file':out.name,'fileBytes':out.stat().st_size,'sha256':digest(out),'encoding':'binary_little_endian float32 standard uncompressed Gaussian PLY, SH DC only, opacity logit, log scale, quaternion wxyz','color':'BOX average source pixels, grayscale, no new texture or inferred hidden detail','sourceCamera':{'position':[0,0,CAMERA_Z],'sensorWidthMm':36,'sensorHeightMm':27,'focalLengthMm':50,'previewFocalLengthMm':54,'maxTruckMeters':.12},'inverseDepthPlanes':{'back':Q_BACK,'right':'qBack + .074*(u-.51)','floor':'qBack + .588*(v-.67)','ceiling':'qBack + .13*(.28-v)','pillar':'1/2.4 if u < .143 + .005*v','selection':'nearest authored surface by max positive q (pillar overrides); d=1/q, meters illustrative'},'planeCounts':dict(counts),'authoredDepthRangeM':[min(depths),max(depths)],'splatShape':'anisotropic Gaussians: tangents from source-ray samples on same authored plane, sigma .8 sample spacing, thickness .24 min sigma, peak opacity .99','limitations':'One synthetic photo with manually declared planes, no real room scan, no AI/photogrammetric inference, no unseen surfaces, no relighting; only bounded lateral view.'}
(DEST/'PROVENANCE.json').write_text(json.dumps(provenance,indent=2)+'\n')
print(out, out.stat().st_size, provenance['sha256'],counts)
