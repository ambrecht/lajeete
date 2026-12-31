#!/usr/bin/env python3
"""Prepare original silent authored image-plane video from project's ballroom.
No generative-video model, external footage, score or reconstruction.
"""
from PIL import Image
from pathlib import Path
from hashlib import sha256
import subprocess,json
ROOT=Path(__file__).resolve().parents[1]
source=ROOT/'public/demo/images/03-ballroom.jpg';dest=ROOT/'public/demo/video';dest.mkdir(parents=True,exist_ok=True)
image=Image.open(source).convert('RGB');assert image.size==(960,720)
W,H=image.size;FPS=24;SECONDS=7;N=FPS*SECONDS;SCALE=1.08
keys=((0,0),(1.75,-.12),(3.5,0),(5.25,.12),(7,0))
def sample(t):
 for (a,x),(b,y) in zip(keys,keys[1:]):
  if t<=b:
   p=(t-a)/(b-a);p=p*p*(3-2*p);return x+(y-x)*p
 return 0
files=[('ballroom-prepared-camera.mp4',['-c:v','libx264','-preset','medium','-crf','20','-pix_fmt','yuv420p','-g','24','-bf','0','-movflags','+faststart']),('ballroom-prepared-camera.webm',['-c:v','libvpx-vp9','-b:v','0','-crf','31','-pix_fmt','yuv420p','-g','24','-row-mt','1','-deadline','good','-cpu-used','4'])]
outputs=[]
for name,options in files:
 out=dest/name
 command=['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-an',*options,str(out)]
 process=subprocess.Popen(command,stdin=subprocess.PIPE)
 try:
  for i in range(N):
   t=i/FPS;cx=.5+sample(t)/(7.2*.72);cw=W/SCALE;ch=H/SCALE;left=cx*W-cw/2;top=H/2-ch/2
   frame=image.transform((W,H),Image.Transform.EXTENT,(left,top,left+cw,top+ch),Image.Resampling.BICUBIC)
   process.stdin.write(frame.tobytes())
 finally:process.stdin.close()
 if process.wait()!=0:raise Exception('FFmpeg encode failed')
 outputs.append({'file':name,'sha256':sha256(out.read_bytes()).hexdigest(),'bytes':out.stat().st_size,'options':options})
probe=subprocess.check_output(['ffmpeg','-version'],text=True).splitlines()[0]
provenance={'schemaVersion':1,'kind':'AUTHORED_PREPARED_IMAGE_PLANE_VIDEO_NOT_GENERATIVE_MODEL','source':'../images/03-ballroom.jpg','sourceSha256':sha256(source.read_bytes()).hexdigest(),'dimensions':[W,H],'fps':FPS,'frames':N,'durationSeconds':SECONDS,'silent':True,'camera':'Same numeric bounded 7s x truck interpreted as 2D crop, scale1.08, centerX=.5+x/(7.2*.72), piecewise smoothstep; no real spatial projection. Bicubic source crop at fixed 24fps sample times i/24.','keys':keys,'ffmpeg':probe,'outputs':outputs,'limitations':'No generative video model, inferred new detail, external clip, real room, optical camera or copyrighted film source. Native video playback capability tested separately.'}
(dest/'PROVENANCE.json').write_text(json.dumps(provenance,indent=2)+'\n')
print(json.dumps(provenance,indent=2))
