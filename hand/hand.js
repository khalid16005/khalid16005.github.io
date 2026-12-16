// Kestrel hand tracker: camera + hand landmarks + green lines + simple gestures.
// Everything runs on this device. Works offline once its files are saved.
import { FilesetResolver, HandLandmarker, FaceLandmarker } from "./vision_bundle.mjs";

const here = new URL(".", import.meta.url).href;
const CONNECTIONS = HandLandmarker.HAND_CONNECTIONS;

export async function createHandTracker({ gpu = false, video: givenVideo = null } = {}) {
  const fileset = await FilesetResolver.forVisionTasks(here);
  const landmarker = await HandLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: here + "hand_landmarker.task", delegate: gpu ? "GPU" : "CPU" },
    runningMode: "VIDEO", numHands: 1, minHandDetectionConfidence: 0.5, minTrackingConfidence: 0.5
  });

  // iPhone Safari only delivers camera frames to a video that is on the page, so use one that is
  const video = givenVideo || document.createElement("video");
  video.playsInline = true; video.muted = true; video.autoplay = true; video.setAttribute("playsinline", ""); video.setAttribute("muted", ""); video.setAttribute("autoplay", "");
  if (!video.isConnected) { video.style.cssText = "position:fixed;left:0;top:0;width:2px;height:2px;opacity:0.01;pointer-events:none"; document.body.appendChild(video); }
  const state = { x: 0, y: 0, px: 0.5, py: 0.5, action: false, gesture: "none", seen: false, fingers: 0, landmarks: null, mood: "", face: false };
  let faceLm = null, frameNo = 0; const moods = [];
  async function enableFace() {
    if (faceLm) return;
    faceLm = await FaceLandmarker.createFromOptions(fileset, { baseOptions: { modelAssetPath: here + "face_landmarker.task", delegate: gpu ? "GPU" : "CPU" }, runningMode: "VIDEO", numFaces: 1, outputFaceBlendshapes: true });
  }
  function readFace() {
    let r = null; try { r = faceLm.detectForVideo(video, performance.now() + 0.5); } catch (e) { return; }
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
  let stream = null, running = false, lastVideoTime = -1, lastSeen = 0, canvases = new Set();

  async function start() {
    if (running) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("NoCamera: this browser can't use the camera here");
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    video.srcObject = stream;
    try { await video.play(); } catch (e) {}
    // wait until real frames arrive (up to 6 seconds)
    const t0 = performance.now();
    while (video.readyState < 2 && performance.now() - t0 < 6000) await new Promise(r => setTimeout(r, 100));
    if (video.readyState < 2) throw new Error("NoFrames: the camera started but sent no picture");
    running = true; requestAnimationFrame(loop);
  }
  function stop() {
    running = false;
    if (stream) for (const t of stream.getTracks()) t.stop();
    stream = null; video.srcObject = null;
    Object.assign(state, { x: 0, y: 0, action: false, gesture: "none", seen: false, landmarks: null });
    for (const c of canvases) c.getContext("2d").clearRect(0, 0, c.width, c.height);
    emit();
  }

  const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function read(lm) {
    const wrist = lm[0], size = d(lm[0], lm[9]) || 0.1;
    const ext = [[8, 6], [12, 10], [16, 14], [20, 18]].map(([t, p]) => d(lm[t], wrist) > d(lm[p], wrist) * 1.12);
    const thumb = d(lm[4], lm[17]) > d(lm[3], lm[17]) * 1.08 && d(lm[4], lm[5]) > size * 0.45;
    const n = ext.filter(Boolean).length;
    const pinch = d(lm[4], lm[8]) / size < 0.33;
    let g = "hand";
    if (pinch && !ext[1]) g = "pinch";
    else if (n === 0 && !thumb) g = "fist";
    else if (n === 0 && thumb && lm[4].y < wrist.y - size * 0.3) g = "thumbs up";
    else if (n >= 4) g = "open hand";
    else if (ext[0] && ext[1] && !ext[2] && !ext[3]) g = "peace";
    else if (ext[0] && !ext[1] && !ext[2] && !ext[3]) g = "pointing";
    // palm centre controls movement (mirrored, like a mirror)
    const cx = (lm[0].x + lm[5].x + lm[9].x + lm[13].x + lm[17].x) / 5, cy = (lm[0].y + lm[5].y + lm[9].y + lm[13].y + lm[17].y) / 5;
    const dz = v => { const a = Math.abs(v); return a < 0.12 ? 0 : Math.sign(v) * Math.min(1, (a - 0.12) / 0.6); };
    const tx = dz((0.5 - cx) / 0.22), ty = dz((0.5 - cy) / 0.2);
    state.px = 1 - cx; state.py = cy; // mirrored, 0..1 across the picture
    // air cursor: the point between thumb tip and index tip (it stays still when you pinch)
    state.tipX = 1 - (lm[4].x + lm[8].x) / 2; state.tipY = (lm[4].y + lm[8].y) / 2;
    const pr = d(lm[4], lm[8]) / size;
    state.pinch = state.pinch ? pr < 0.42 : pr < 0.26;
    // hand twist (for rotating things): angle of wrist -> middle knuckle, mirrored
    state.roll = Math.atan2(lm[9].y - lm[0].y, -(lm[9].x - lm[0].x));
    state.x += (tx - state.x) * 0.5; state.y += (ty - state.y) * 0.5;
    state.gesture = g; state.fingers = n + (thumb ? 1 : 0);
    state.action = g === "pinch" || g === "fist";
  }

  function draw(lm) {
    for (const c of canvases) {
      const w = video.videoWidth || 640, h = video.videoHeight || 480;
      if (c.width !== w) { c.width = w; c.height = h; }
      const ctx = c.getContext("2d"); ctx.clearRect(0, 0, w, h);
      if (!lm) continue;
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.shadowColor = "rgba(34,255,102,.9)"; ctx.shadowBlur = 10;
      ctx.strokeStyle = "#22ff66"; ctx.lineWidth = Math.max(3, w / 140);
      ctx.beginPath();
      for (const { start, end } of CONNECTIONS) { ctx.moveTo(lm[start].x * w, lm[start].y * h); ctx.lineTo(lm[end].x * w, lm[end].y * h); }
      ctx.stroke();
      ctx.shadowBlur = 0;
      for (let i = 0; i < lm.length; i++) {
        const p = lm[i]; ctx.beginPath(); ctx.arc(p.x * w, p.y * h, [4, 8, 12, 16, 20].includes(i) ? w / 90 : w / 140, 0, Math.PI * 2);
        ctx.fillStyle = [4, 8].includes(i) && state.gesture === "pinch" ? "#ffe14d" : "#ffffff"; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = "#0b8f3a"; ctx.stroke();
      }
    }
  }

  function loop() {
    if (!running) return;
    requestAnimationFrame(loop);
    if (video.readyState < 2 || video.currentTime === lastVideoTime) return;
    lastVideoTime = video.currentTime;
    let res = null;
    try { res = landmarker.detectForVideo(video, performance.now()); } catch (e) { return; }
    const lm = res && res.landmarks && res.landmarks[0];
    if (faceLm && (++frameNo % 3 === 0)) readFace();
    if (lm) { lastSeen = performance.now(); state.seen = true; state.landmarks = lm; read(lm); }
    else if (performance.now() - lastSeen > 300) { Object.assign(state, { x: 0, y: 0, action: false, gesture: "none", seen: false, landmarks: null }); }
    draw(lm || null);
    emit();
  }
  function emit() { for (const f of listeners) { try { f(state); } catch (e) {} } }

  return {
    video, state, start, stop, enableFace,
    get running() { return running; },
    addCanvas(c) { canvases.add(c); }, removeCanvas(c) { canvases.delete(c); },
    onUpdate(f) { listeners.add(f); return () => listeners.delete(f); },
    close() { stop(); try { landmarker.close(); } catch (e) {} }
  };
}
