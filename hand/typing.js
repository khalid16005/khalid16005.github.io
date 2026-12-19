// The camera feed uses object-fit:cover and is mirrored horizontally.
export function project(p,w,h,vw,vh){
 const scale=Math.max(w/vw,h/vh);
 return {x:w/2+(0.5-p.x)*vw*scale,y:h/2+(p.y-0.5)*vh*scale};
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function createFingers(){
 let slots=[null,null];
 return {
  reset(){slots=[null,null]},
  frame(hands,time,mode,threshold){
   const next=[null,null],unused=new Set(hands);
   // Match wrists before allocating new tracks. Detection order can reverse every frame.
   const pairs=[];
   slots.forEach((s,i)=>{
    if(s&&time-s.time<220)for(const h of hands)pairs.push({d:distance(s.wrist,h[0]),i,h});
   });
   for(const {d,i,h} of pairs.sort((a,b)=>a.d-b.d)){
    if(d<0.24&&!next[i]&&unused.delete(h))next[i]={...slots[i],h};
   }
   for(const h of unused){
    const i=next.indexOf(null);if(i<0)break;
    next[i]={h,time,ready:false};
   }
   slots=next.map(s=>{
    if(!s)return null;
    const h=s.h,tip=h[8],base=h[5],size=Math.max(.035,distance(h[9],h[0]));
    const dt=time-s.time;
    const k=!s.tip?1:1-Math.exp(-dt/(distance(tip,s.tip)>.035?19:52));
    const point={x:tip.x,y:tip.y};
    if(s.tip){point.x=s.tip.x+k*(tip.x-s.tip.x);point.y=s.tip.y+k*(tip.y-s.tip.y)}
    const pinch=distance(tip,h[4])/size;
    // Relative depth and finger flexion compensate for translation of the whole hand.
    const z=(base.z-tip.z)/size,y=(tip.y-base.y)/size;
    if(!s.tip){s.z=z;s.y=y;s.since=time;s.down=mode==="pinch"&&pinch<.32}
    const travel=Math.max(z-s.z,(y-s.y)*.87);
    const pressed=mode==='pinch'?pinch<.28:travel>threshold;
    const released=mode==='pinch'?pinch>.43:travel<threshold*.42;
    s.hit=false;
    if(s.down){
     if(released&&time-s.since>110){s.down=false;s.since=time;s.ready=false}
    }else{
     if(!pressed&&time-s.since>85)s.ready=true;
     if(pressed&&s.ready){
      s.down=true;s.hit=true;s.since=time;
     }else if(!pressed){
      const blend=1-Math.exp(-dt/310);
      s.z+=blend*(z-s.z);s.y+=blend*(y-s.y);
     }
    }
    Object.assign(s,{wrist:h[0],tip:point,time,travel});
    return s;
   });
   return slots;
  }
 };
}
