#!/usr/bin/env python3
"""Authored positive depth from exact manually declared D ballroom planes.
No image analysis or inferred surfaces. Keep D sampler and assets immutable."""
from pathlib import Path
from PIL import Image
from hashlib import sha256
import struct,json,collections
ROOT=Path(__file__).resolve().parents[1]
src=ROOT/'public/demo/images/03-ballroom.jpg';dest=ROOT/'public/demo/ballroom'
W,H=240,180
def q_and_region(u,v):
 if u<.143+.005*v:return 1/2.4,'pillar'
 values={'back':1/7.2,'right':1/7.2+.074*(u-.51),'floor':1/7.2+.588*(v-.67),'ceiling':1/7.2+.13*(.28-v)}
 region=max(values,key=values.get);return values[region],region
digest=lambda p:sha256(p.read_bytes()).hexdigest()
raw=[];counts=collections.Counter()
for y in range(H):
 for x in range(W):
  q,r=q_and_region(x/(W-1),y/(H-1));raw.append(round(1000/q));counts[r]+=1
out=dest/'ballroom-authored-depth.u16';out.write_bytes(struct.pack('<'+'H'*len(raw),*raw))
preview=dest/'ballroom-depth-preview.png'
im=Image.new('L',(W,H));im.putdata([round((7200-d)/(7200-2400)*255) for d in raw]);im.save(preview)
p={'schemaVersion':1,'kind':'AUTHORED_SYNTHETIC_DEPTH_NOT_INFERENCE','source':'../images/03-ballroom.jpg','sourceSha256':digest(src),'sourceDimensions':[960,720],'grid':[W,H],'sample':'u=x/239,v=y/179 including boundaries','raw':out.name,'rawBytes':out.stat().st_size,'rawSha256':digest(out),'preview':preview.name,'previewSha256':digest(preview),'encoding':'positive illustrative millimetres, uint16 little endian','rangeMm':[min(raw),max(raw)],'planeCounts':dict(counts),'calibration':{'cameraZ':5,'sourceFocalLengthMm':50,'previewFocalLengthMm':54,'sensorWidthMm':36,'sensorHeightMm':27,'maxTruckMeters':.12},'geometry':'Exact manual inverse-depth equations from GENESIS 3.4 D generator. Pillar q=1/2.4 if u<.143+.005v else maximum q of back=1/7.2, right=back+.074*(u-.51), floor=back+.588*(v-.67), ceiling=back+.13*(.28-v). d=1/q. No AI or recovered hidden detail.'}
(dest/'PROVENANCE.json').write_text(json.dumps(p,indent=2)+'\n');print(json.dumps(p,indent=2))
