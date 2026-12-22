// A classic worker lets MediaPipe load its bundled WASM glue with importScripts.
let detector;
self.onmessage = ({ data: { image, time } }) => {
  try {
    const landmarks = detector.detectForVideo(image, time).landmarks;
    postMessage({ landmarks, time });
  } catch {
    postMessage({ failed: true });
  } finally {
    image.close();
  }
};
import("./ar.js")
  .then((m) => m.createDetector("CPU"))
  .then((lm) => {
    detector = lm;
    postMessage({ ready: true });
  })
  .catch(() => postMessage({ failed: true }));
