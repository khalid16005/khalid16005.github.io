// Inputs update a target. The render loop interpolates it independently of camera FPS.
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
export function orbit(view,dx,dy){
  view.spin=false;
  view.spinVel=0;
  view.rotY+=dx;
  view.rotX=clamp(view.rotX+dy,-1.35,1.35);
}
export function zoom(view,distance){
  if(Number.isFinite(distance))view.dist=clamp(distance,view.minD,view.maxD);
}

export function followHands(v,s,now,sensitivity){
  const prev=v.hand;
  v.hand=null;
  if(!s.tracked||v.touching)return;
  const grab=s.pinch||s.gesture==='fist';
  const hand={x:s.px,y:s.py,gesture:s.gesture,grab,time:now};
  v.hand=hand;
  if(s.allLandmarks?.length===2){
    const [a,b]=s.allLandmarks;
    hand.span=Math.hypot(a[9].x-b[9].x,a[9].y-b[9].y);
    if(hand.span<0.12){v.hand=null;return}
    if(!prev?.span||now-prev.time>220){
      hand.start=hand.span;
      hand.distance=v.dist;
    }else{
      hand.span=prev.span+0.38*(hand.span-prev.span);
      hand.start=prev.start;
      hand.distance=prev.distance;
      if(Math.abs(hand.span-hand.start)>0.008)zoom(v,hand.distance*hand.start/hand.span);
    }
    return;
  }
  if(!prev||prev.span||now-prev.time>220)return;
  const dx=hand.x-prev.x,dy=hand.y-prev.y;
  if(Math.hypot(dx,dy)>0.2)return; // switched primary hands
  if(grab&&prev.grab){
    if(Math.hypot(dx,dy)<0.0025){hand.x=prev.x;hand.y=prev.y;return}
    orbit(v,dx*7*sensitivity,dy*4*sensitivity);
  }else if(!grab&&hand.gesture==='open hand'&&prev.gesture===hand.gesture&&Math.abs(dx)>0.022){
    v.spin=false;
    v.spinVel=clamp(dx*3200/Math.max(20,now-prev.time)*sensitivity,-5,5);
  }else if(hand.gesture==='thumbs up'&&prev.gesture!==hand.gesture&&now-(v.toggleTime??-Infinity)>850){
    v.toggleTime=now;v.spin=!v.spin;v.spinVel=0;
  }
}

export function bindOrbit(canvas,v){
  const points=new Map();
  let startSpan=0,startDist=0;
  canvas.addEventListener('pointerdown',e=>{
    if(points.size>=2)return;
    try{canvas.setPointerCapture(e.pointerId)}catch{}
    points.set(e.pointerId,{x:e.clientX,y:e.clientY});
    v.touching=true;v.hand=null;orbit(v,0,0);
    if(points.size===2){
      const [a,b]=points.values();
      startSpan=Math.hypot(a.x-b.x,a.y-b.y);startDist=v.dist;
    }
  });
  canvas.addEventListener('pointermove',e=>{
    const p=points.get(e.pointerId);if(!p)return;
    if(points.size===1)orbit(v,(e.clientX-p.x)*0.01,(e.clientY-p.y)*0.007);
    p.x=e.clientX;p.y=e.clientY;
    if(points.size===2){
      const [a,b]=points.values();
      const span=Math.hypot(a.x-b.x,a.y-b.y);
      if(span>2&&startSpan>2)zoom(v,startDist*startSpan/span);
    }
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{
    points.delete(e.pointerId);v.touching=points.size>0;
  });
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    zoom(v,v.dist*Math.exp(clamp(e.deltaY*0.001,-0.5,0.5)));
  },{passive:false});
}

export function cameraPose(v,dt){
  const pose=v.pose??={rotX:v.rotX,rotY:v.rotY,dist:v.dist};
  const alpha=1-Math.exp(-dt/(v.touching?0.022:0.065));
  for(const key of ['rotX','rotY','dist'])pose[key]+=(v[key]-pose[key])*alpha;
  return pose;
}
