// Kestrel hand tracker v4: camera + hand landmarks + green lines + gestures + mood.
// Everything runs on this device. Works offline once its files are saved.
import { FilesetResolver, HandLandmarker, FaceLandmarker } from "./vision_bundle.mjs";

const here = new URL(".", import.meta.url).href;
const CONNECTIONS = HandLandmarker.HAND_CONNECTIONS;

// One Euro filter: very steady when the hand is still, still quick when it moves fast
class OneEuro {
  constructor(minCutoff = 1.0, beta = 0.02, dCutoff = 1.0) { this.minCutoff = minCutoff; this.beta = beta; this.dCutoff = dCutoff; this.x = null; this.dx = 0; this.t = 0; }
  static a(cutoff, dt) { const r = 2 * Math.PI * cutoff * dt; return r / (r + 1); }
  filter(v, t) {
    if (this.x === null) { this.x = v; this.t = t; return v; }
    const dt = Math.max(1e-3, (t - this.t) / 1000); this.t = t;
    const dx = (v - this.x) / dt; this.dx += OneEuro.a(this.dCutoff, dt) * (dx - this.dx);
    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx);
    this.x += OneEuro.a(cutoff, dt) * (v - this.x); return this.x;
  }
  reset() { this.x = null; this.dx = 0; }
}

async function makeLandmarker(fileset, delegate) {
  return HandLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: here + "hand_landmarker.task", delegate },
    runningMode: "VIDEO", numHands: 2,
    minHandDetectionConfidence: 0.50, minHandPresenceConfidence: 0.50, minTrackingConfidence: 0.50
  });
}

export async function createHandTracker({ gpu = true, video: givenVideo = null } = {}) {
  const fileset = await FilesetResolver.forVisionTasks(here);
  let delegate = gpu ? "GPU" : "CPU", landmarker;
  try { landmarker = await makeLandmarker(fileset, delegate); }
  catch (e) { delegate = "CPU"; landmarker = await makeLandmarker(fileset, "CPU"); }

  // iPhone Safari only delivers camera frames to a video that is on the page, so use one that is
  const video = givenVideo || document.createElement("video");
  video.playsInline = true; video.muted = true; video.autoplay = true; video.setAttribute("playsinline", ""); video.setAttribute("muted", ""); video.setAttribute("autoplay", "");
  if (!video.isConnected) { video.style.cssText = "position:fixed;left:0;top:0;width:2px;height:2px;opacity:0.01;pointer-events:none"; document.body.appendChild(video); }

  const state = { x: 0, y: 0, px: 0.5, py: 0.5, tipX: 0.5, tipY: 0.5, roll: 0, action: false, pinch: false, gesture: "none", seen: false, fingers: 0, landmarks: null, mood: "", face: false, fps: 0, engine: delegate, hands: 0 };
  let faceLm = null, faceActive=false, faceLoading=null, frameNo = 0; const moods = [];
  async function enableFace() {
    faceActive=true; if (faceLm) return; if(faceLoading)return faceLoading;
    try { faceLm = await FaceLandmarker.createFromOptions(fileset, { baseOptions: { modelAssetPath: here + "face_landmarker.task", delegate }, runningMode: "VIDEO", numFaces: 1, outputFaceBlendshapes: true }); }
    catch (e) { faceLm = await FaceLandmarker.createFromOptions(fileset, { baseOptions: { modelAssetPath: here + "face_landmarker.task", delegate: "CPU" }, runningMode: "VIDEO", numFaces: 1, outputFaceBlendshapes: true }); }
  }
  function readFace(ts) {
    let r = null; try { r = faceLm.detectForVideo(video, ts); } catch (e) { return; }
    const cats = r && r.faceBlendshapes && r.faceBlendshapes[0] && r.faceBlendshapes[0].categories;
    if (!cats) { state.face = false; return; }
    state.face = true;
    const b = {}; for (const c of cats) b[c.categoryName] = c.score;
    const smile = ((b.mouthSmileLeft || 0) + (b.mouthSmileRight || 0)) / 2, frown = ((b.mouthFrownLeft || 0) + (b.mouthFrownRight || 0)) / 2;
    const browDown = ((b.browDownLeft || 0) + (b.browDownRight || 0)) / 2, wide = ((b.eyeWideLeft || 0) + (b.eyeWideRight || 0)) / 2;
    let m = "calm";
    if (smile > 0.45) m = "happy";
    else if ((b.jawOpen || 0) > 0.35 && (wide > 0.2 || (b.browInnerUp || 0) > 0.4)) m = "surprised";
    else if (browDown > 0.45) m = "angry";
    else if (frown > 0.2 || ((b.browInnerUp || 0) > 0.35 && smile < 0.1)) m = "sad";
    moods.push(m); if (moods.length > 12) moods.shift();
    const count = {}; for (const x of moods) count[x] = (count[x] || 0) + 1;
    state.mood = Object.entries(count).sort((a, b2) => b2[1] - a[1])[0][0];
  }

  const listeners = new Set();
  let stream = null, running = false, lastVideoTime = -1, lastSeen = 0, canvases = new Set(), gpuErrors = 0;
  let epoch=0,lastInfer=-Infinity,interval=32,switching=false,frameId=null,frameKind='';
  const lmFilters = Array.from({ length: 21 }, () => [new OneEuro(1.4, 0.6), new OneEuro(1.4, 0.6), new OneEuro(1.4, 0.6)]);
  const tipF = [new OneEuro(1.7, 2.5), new OneEuro(1.7, 2.5)];
  let primary = null, gHist = [], pinchHist = [], fpsT = performance.now(), fpsN = 0;

  async function start() {
    if (running) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("NoCamera: this browser can't use the camera here");
    const run=++epoch;
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24, max: 30 } }, audio: false }); }
    catch (e) { if (/Overconstrained/i.test(e && e.name)) stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false }); else throw e; }
    if(run!==epoch||document.hidden){stop();return}
    video.srcObject = stream;
    try { await video.play(); } catch (e) {}
    const t0 = performance.now();
    while (run===epoch && video.readyState < 2 && performance.now() - t0 < 6000) await new Promise(r => setTimeout(r, 100));
    if(run!==epoch)return;
    if (video.readyState < 2) {stop();throw new Error("NoFrames: the camera started but sent no picture");}
    running = true; lastVideoTime=-1; lastInfer=-Infinity; lastSeen=0; fpsN=0; fpsT=performance.now(); resetFilters(); interval=32; schedule(run);
  }
  function schedule(run) {
    if (!running || run!==epoch) return;
    const next=()=>{if(!running||run!==epoch)return;try{loop()}finally{schedule(run)}};
    if(video.requestVideoFrameCallback){frameKind="video";frameId=video.requestVideoFrameCallback(next);}
    else{frameKind="raf";frameId=requestAnimationFrame(next);}
  }
  function stop() {
    running=false; ++epoch;
    if(frameId!==null){try{if(frameKind==="video")video.cancelVideoFrameCallback?.(frameId);else cancelAnimationFrame(frameId)}catch{}frameId=null;}
    if(stream)for(const t of stream.getTracks())t.stop();
    stream=null;video.srcObject=null;faceActive=false;moods.length=0;
    Object.assign(state,{x:0,y:0,action:false,pinch:false,gesture:"none",seen:false,tracked:false,landmarks:null,hands:0,allLandmarks:[],face:false,mood:"",fps:0});
    for(const c of canvases)c.getContext("2d").clearRect(0,0,c.width,c.height);
    resetFilters();emit();
  }
  function resetFilters() { for (const f of lmFilters) for (const g of f) g.reset(); tipF[0].reset(); tipF[1].reset(); primary = null; gHist = []; pinchHist = []; state.pinch=false; }

  const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const d3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z - b.z) * 0.8);
  const center = lm => ({ x: (lm[0].x + lm[9].x) / 2, y: (lm[0].y + lm[9].y) / 2 });
  const spanOf = lm => { let x1 = 1, x2 = 0, y1 = 1, y2 = 0; for (const p of lm) { x1 = Math.min(x1, p.x); x2 = Math.max(x2, p.x); y1 = Math.min(y1, p.y); y2 = Math.max(y2, p.y); } return (x2 - x1) * (y2 - y1); };

  // with two hands in view, keep following the same one (else the closest, biggest one)
  function choose(all) {
    if (all.length === 1) return all[0];
    if (primary) { let best = null, bd = 1e9; for (const lm of all) { const c = center(lm), dd = Math.hypot(c.x - primary.x, c.y - primary.y); if (dd < bd) { bd = dd; best = lm; } } if (bd < 0.25) return best; }
    return all.reduce((a, b) => spanOf(b) > spanOf(a) ? b : a);
  }
  function smooth(raw, t) { return raw.map((p, i) => ({ x: lmFilters[i][0].filter(p.x, t), y: lmFilters[i][1].filter(p.y, t), z: lmFilters[i][2].filter(p.z || 0, t) })); }
  function stable(hist, v, n) { hist.push(v); if (hist.length > n) hist.shift(); const c = {}; for (const h of hist) c[h] = (c[h] || 0) + 1; return Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]; }

  function read(lm, raw, t) {
    const wrist = lm[0], size = d(lm[0], lm[9]) || 0.1, size3 = d3(raw[0], raw[9]) || 0.1;
    const ext = [[8, 6], [12, 10], [16, 14], [20, 18]].map(([tp, p]) => d(lm[tp], wrist) > d(lm[p], wrist) * 1.12);
    const thumb = d(lm[4], lm[17]) > d(lm[3], lm[17]) * 1.08 && d(lm[4], lm[5]) > size * 0.45;
    const n = ext.filter(Boolean).length;
    // pinch: 3D distance on the raw points (quick), with hysteresis and a 2-frame check (no flicker)
    const pr = d3(raw[4], raw[8]) / size3;
    const want = state.pinch ? pr < 0.43 : pr < 0.25;
    pinchHist.push(want); if (pinchHist.length > 2) pinchHist.shift();
    if (pinchHist.length===2 && pinchHist.every(Boolean)) state.pinch = true; else if (pinchHist.every(v => !v)) state.pinch = false;
    let g = "hand";
    if (state.pinch) g = "pinch";
    else if (n === 0 && !thumb) g = "fist";
    else if (n === 0 && thumb && lm[4].y < wrist.y - size * 0.3) g = "thumbs up";
    else if (n >= 4) g = "open hand";
    else if (ext[0] && ext[1] && !ext[2] && !ext[3]) g = "peace";
    else if (ext[0] && !ext[1] && !ext[2] && !ext[3]) g = "pointing";
    state.gesture = stable(gHist, g, 3);
    if(state.pinch)state.gesture="pinch";
    else if(state.gesture==="pinch")state.gesture=g;
    const cx = (lm[0].x + lm[5].x + lm[9].x + lm[13].x + lm[17].x) / 5, cy = (lm[0].y + lm[5].y + lm[9].y + lm[13].y + lm[17].y) / 5;
    const dz = v => { const a = Math.abs(v); return a < 0.1 ? 0 : Math.sign(v) * Math.min(1, (a - 0.1) / 0.55); };
    state.x = dz((0.5 - cx) / 0.22); state.y = dz((0.5 - cy) / 0.2);
    state.px = 1 - cx; state.py = cy;
    // air cursor: between thumb tip and index tip (stays still while pinching), extra-smooth
    state.tipX = tipF[0].filter(1 - raw[8].x, t); state.tipY = tipF[1].filter(raw[8].y, t);
    state.roll = Math.atan2(lm[9].y - lm[0].y, -(lm[9].x - lm[0].x));
    state.fingers = n + (thumb ? 1 : 0);
    state.action = state.pinch || (gHist.length>=2 && state.gesture==="fist");
  }

  function draw(lm,pinching,others=[]) {
    for(const c of canvases){
      if(!c.isConnected||!c.getClientRects().length)continue;
      const vw=video.videoWidth||640,vh=video.videoHeight||480,w=Math.min(640,vw),h=Math.round(w*vh/vw);
      if(c.width!==w||c.height!==h){c.width=w;c.height=h}
      const ctx=c.getContext("2d");ctx.clearRect(0,0,w,h);
      const hands=lm?[lm,...others]:others;
      for(let j=0;j<hands.length;j++){
        const pts=hands[j];if(!pts||pts.length!==21)continue;
        const lw=Math.max(2,w/230);ctx.lineCap="round";ctx.lineJoin="round";ctx.shadowBlur=0;ctx.strokeStyle=j?"#65cfff":"#22ff66";ctx.lineWidth=lw;
        ctx.beginPath();for(const {start,end} of CONNECTIONS){ctx.moveTo(pts[start].x*w,pts[start].y*h);ctx.lineTo(pts[end].x*w,pts[end].y*h)}ctx.stroke();
        for(let i=0;i<21;i++){const p=pts[i];ctx.beginPath();ctx.arc(p.x*w,p.y*h,[4,8,12,16,20].includes(i)?lw*1.7:lw,0,Math.PI*2);ctx.fillStyle=!j&&pinching&&(i===4||i===8)?"#ffe14d":"#fff";ctx.fill();}
      }
    }
  }

  function loop() {
    if(!running||document.hidden||video.readyState<2||video.currentTime===lastVideoTime||switching)return;
    const t=performance.now();if(t-lastInfer+2<interval)return;
    lastVideoTime=video.currentTime;lastInfer=t;
    let res;
    try{res=landmarker.detectForVideo(video,t);gpuErrors=0}
    catch(e){
      resetFilters();Object.assign(state,{x:0,y:0,seen:false,tracked:false,pinch:false,action:false,gesture:"none",landmarks:null,allLandmarks:[],hands:0});draw(null,false);emit();
      if(delegate==="GPU"&&++gpuErrors>3&&!switching){
        switching=true;makeLandmarker(fileset,"CPU").then(l=>{try{landmarker.close()}catch{}landmarker=l;delegate="CPU";state.engine="CPU";gpuErrors=0;resetFilters()}).catch(()=>{gpuErrors=0}).finally(()=>{switching=false});
      }
      return;
    }
    const cost=performance.now()-t;interval=Math.min(110,Math.max(32,interval*0.8+Math.max(32,cost*1.4)*0.2));
    fpsN++;if(t-fpsT>1000){state.fps=Math.round(fpsN*1000/(t-fpsT));fpsN=0;fpsT=t}
    if(faceActive&&faceLm&&++frameNo%8===0)readFace(t+0.5);
    const all=(res&&res.landmarks||[]).filter(l=>l.length===21);
    state.hands=all.length;state.tracked=!!all.length;state.allLandmarks=all;
    const raw=all.length?choose(all):null;
    if(raw){
      const c=center(raw);
      if(!state.seen||t-lastSeen>180||(primary&&Math.hypot(c.x-primary.x,c.y-primary.y)>0.26)){resetFilters();state.pinch=false}
      lastSeen=t;state.seen=true;primary=c;
      const lm=smooth(raw,t);state.landmarks=lm;read(lm,raw,t);draw(lm,state.pinch,all.filter(x=>x!==raw));
    }else{
      state.pinch=false;state.action=false;state.x=0;state.y=0;pinchHist=[];gHist=[];
      if(t-lastSeen>120){Object.assign(state,{seen:false,gesture:"none",landmarks:null});draw(null,false)}
    }
    emit();
  }
  function emit() { for (const f of listeners) { try { f(state); } catch (e) {} } }

  return {
    video, state, start, stop, enableFace,
    setFaceActive(v){faceActive=!!v;if(!faceActive){state.face=false;state.mood='';}},
    get running() { return running; },
    addCanvas(c) { canvases.add(c); }, removeCanvas(c) { canvases.delete(c); },
    onUpdate(f) { listeners.add(f); return () => listeners.delete(f); },
    close() { stop(); try { landmarker.close();faceLm?.close(); } catch (e) {} }
  };
}
