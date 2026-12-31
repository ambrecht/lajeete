#!/usr/bin/env python3
"""Provisional original, non-musical guide track. No protected source material or music."""
import array, json, math, pathlib, random, subprocess, tempfile, wave

ROOT=pathlib.Path(__file__).resolve().parents[1]
SHOTS=json.loads((ROOT/"src/domain/demo-shots.json").read_text())
RATE=22050
DURATION=82
rng=random.Random(31012026)
SAMPLES=RATE*DURATION
left=array.array('f',[0])*SAMPLES
right=array.array('f',[0])*SAMPLES
low=0.0
# Soft, deliberately non-pitched environmental noise. Silence at opening and end.
for i in range(SAMPLES):
    t=i/RATE
    fade=max(0,min(1,(t-.5)/2,(78.5-t)/3))
    low=.985*low+.015*(rng.random()*2-1)
    air=low*.16+(rng.random()*2-1)*.008
    left[i]=air*fade
    right[i]=(air*.90+(rng.random()*2-1)*.003)*fade
# A few handmade, non-musical footstep-like transients, not a rhythm.
for when in (1.2,2.52,10.05,27.2,35.9,62.15,71.2):
    base=int(when*RATE); low=0.
    for i in range(int(.22*RATE)):
        low=.94*low+.06*(rng.random()*2-1)
        v=low*.25*math.exp(-i/(RATE*.055))
        left[base+i]+=v;right[base+i]+=v*.65
metadata=[]
start=0.
with tempfile.TemporaryDirectory() as temp:
    temp=pathlib.Path(temp)
    for i,(key,title,line,alt) in enumerate(SHOTS):
        text=temp/"text.txt";text.write_text(line,encoding="utf-8")
        voice=temp/"voice.wav"
        subprocess.run(["ffmpeg","-v","error","-y","-f","lavfi","-i",f"flite=voice=slt:textfile={text}","-ar",str(RATE),"-ac","1","-c:a","pcm_s16le",str(voice)],check=True)
        with wave.open(str(voice),"rb") as wav:
            samples=array.array('h');samples.frombytes(wav.readframes(wav.getnframes()))
        if len(samples)>int(5.2*RATE):
            factor=len(samples)/(5.15*RATE)
            fast=temp/"fast.wav"
            subprocess.run(["ffmpeg","-v","error","-y","-i",str(voice),"-af",f"atempo={factor:.6f}",str(fast)],check=True)
            with wave.open(str(fast),"rb") as wav:
                samples=array.array('h');samples.frombytes(wav.readframes(wav.getnframes()))
        pos=int((start+.75)*RATE)
        for k,s in enumerate(samples):
            if pos+k>=SAMPLES: break
            v=s/32768*.78
            left[pos+k]+=v;right[pos+k]+=v
        metadata.append({"scene":key,"voiceStartSeconds":round(start+.75,2),"voiceDurationSeconds":round(len(samples)/RATE,3),"text":line})
        start+=7-(1 if i in (1,3,7,10) else 0)
    wav=temp/"mix.wav"
    peak=max(max(abs(v) for v in left),max(abs(v) for v in right),.01)
    factor=min(1.,.88/peak)
    stereo=array.array('h')
    for l,r in zip(left,right): stereo.extend((round(l*factor*32767),round(r*factor*32767)))
    with wave.open(str(wav),"wb") as out:
        out.setnchannels(2);out.setsampwidth(2);out.setframerate(RATE);out.writeframes(stereo.tobytes())
    target=ROOT/"public/demo/audio/guide-track.mp3"
    subprocess.run(["ffmpeg","-v","error","-y","-i",str(wav),"-codec:a","libmp3lame","-b:a","96k",str(target)],check=True)
(ROOT/"public/demo/audio/guide-track.json").write_text(json.dumps({"durationSeconds":DURATION,"kind":"original provisional synthetic speech (Flite slt) + deterministic non-musical noise/foley","seed":31012026,"cues":metadata},indent=2)+"\n")
