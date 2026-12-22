import { surface } from "./plane.js";
let tracker;
self.onmessage = ({ data: { pixels, w, h, corners, roll } }) => {
  const gray = new Uint8Array(w * h);
  for (let i = 0; i < gray.length; i++)
    gray[i] = (pixels[4 * i] + 2 * pixels[4 * i + 1] + pixels[4 * i + 2]) >> 2;
  if (corners) tracker = surface(gray, w, h, corners);
  self.postMessage({
    count: tracker.count,
    quad: corners || tracker.track(gray, roll),
  });
};
