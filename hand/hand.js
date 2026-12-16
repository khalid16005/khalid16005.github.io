// Kestrel hand tracker: camera + hand landmarks + green lines + simple gestures.
// Everything runs on this device. Works offline once its files are saved.
import { FilesetResolver, HandLandmarker } from "./vision_bundle.mjs";

const here = new URL(".", import.meta.url).href;
const CONNECTIONS = HandLandmarker.HAND_CONNECTIONS;

export async function createHandTracker({ gpu = false } = {}) {
  const fileset = await FilesetResolver.forVisionTasks(here);
  const landmarker = await HandLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: here + "hand_landmarker.task", delegate: gpu ? "GPU" : "CPU" },
    runningMode: "VIDEO", numHands: 1, minHandDetectionConfidence: 0.5, minTrackingConfidence: 0.5
  });

  const video = document.createElement("video");
  video.playsInline = true; video.muted = true; video.setAttribute("playsinline", ""); video.setAttribute("muted", "");
  const state = { x: 0, y: 0, action: false, gesture: "none", seen: false, fingers: 0, landmarks: null };
  const listeners = new Set();
  let stream = null, running = false, lastVideoTime = -1, lastSeen = 0, canvases = new Set();

  async function start() {
    if (running) return;
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    video.srcObject = stream; await video.play();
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
    if (lm) { lastSeen = performance.now(); state.seen = true; state.landmarks = lm; read(lm); }
    else if (performance.now() - lastSeen > 300) { Object.assign(state, { x: 0, y: 0, action: false, gesture: "none", seen: false, landmarks: null }); }
    draw(lm || null);
    emit();
  }
  function emit() { for (const f of listeners) { try { f(state); } catch (e) {} } }

  return {
    video, state, start, stop,
    get running() { return running; },
    addCanvas(c) { canvases.add(c); }, removeCanvas(c) { canvases.delete(c); },
    onUpdate(f) { listeners.add(f); return () => listeners.delete(f); },
    close() { stop(); try { landmarker.close(); } catch (e) {} }
  };
}
