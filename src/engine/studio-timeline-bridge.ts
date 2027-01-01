/** UI-only bridge: preview remains the sole time authority; only the timeline
 * subscriber updates per frame, never the whole editor or project metadata. */
export class StudioTimelineBridge {
 private time=0;private listeners=new Set<()=>void>();private seekHandler:((time:number)=>void)|null=null;
 read=()=>this.time;
 subscribe=(fn:()=>void)=>{this.listeners.add(fn);return()=>{this.listeners.delete(fn)}};
 publish(time:number){if(time===this.time)return;this.time=time;for(const fn of this.listeners)fn();}
 connect(seek:(time:number)=>void){this.seekHandler=seek;return()=>{if(this.seekHandler===seek)this.seekHandler=null;};}
 seek(time:number){this.seekHandler?.(time);}
}
