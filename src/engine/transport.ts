import { clampTime } from "./timeline";

export type TransportStatus="paused"|"playing"|"ended";
/** UI-independent seconds-based transport. 'now' is supplied by the caller in seconds. */
export class Transport {
  private anchorTime=0;
  private anchorClock=0;
  private _status:TransportStatus="paused";
  private rate=1;
  constructor(readonly duration:number) {
    if(!Number.isFinite(duration)||duration<=0) throw new RangeError("Invalid timeline duration");
  }
  get status(){return this._status}
  get playbackRate(){return this.rate}
  position(now:number){
    const value=this._status==="playing"?this.anchorTime+Math.max(0,now-this.anchorClock)*this.rate:this.anchorTime;
    return clampTime(value,this.duration);
  }
  play(now:number){
    if(this._status==="playing") return;
    if(this.anchorTime>=this.duration)this.anchorTime=0;
    this.anchorClock=now;this._status="playing";
  }
  pause(now:number){
    this.anchorTime=this.position(now);this.anchorClock=now;
    this._status=this.anchorTime>=this.duration?"ended":"paused";
  }
  seek(seconds:number,now:number){
    this.anchorTime=clampTime(seconds,this.duration);this.anchorClock=now;
    if(this.anchorTime>=this.duration)this._status="ended";
    else if(this._status==="ended")this._status="paused";
  }
  sync(seconds:number,now:number){
    this.seek(seconds,now);
  }
  rateChange(rate:number,now:number){
    if(!Number.isFinite(rate)||rate<0.25||rate>2)throw new RangeError("Unsupported rate");
    this.anchorTime=this.position(now);this.anchorClock=now;this.rate=rate;
  }
  tick(now:number){
    const time=this.position(now);
    if(time>=this.duration){this.anchorTime=this.duration;this._status="ended";}
    return time;
  }
  stop(now:number){this.seek(0,now);this.pause(now);}
}
