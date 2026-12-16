// Kestrel's eyes for photos: finds objects and names what a picture shows, on this device.
import { FilesetResolver, ImageClassifier, ObjectDetector } from "./vision_bundle.mjs";
const here = new URL(".", import.meta.url).href;
export async function createSeer({ gpu = false } = {}) {
  const fileset = await FilesetResolver.forVisionTasks(here);
  const delegate = gpu ? "GPU" : "CPU";
  const [classifier, detector] = await Promise.all([
    ImageClassifier.createFromOptions(fileset, { baseOptions: { modelAssetPath: here + "efficientnet_lite0.tflite", delegate }, maxResults: 5, scoreThreshold: 0.05, runningMode: "IMAGE" }),
    ObjectDetector.createFromOptions(fileset, { baseOptions: { modelAssetPath: here + "efficientdet_lite0.tflite", delegate }, maxResults: 10, scoreThreshold: 0.35, runningMode: "IMAGE" })
  ]);
  return {
    see(img) {
      const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
      const labels = ((classifier.classify(img).classifications[0] || {}).categories || []).map(c => ({ name: c.categoryName || c.displayName, score: c.score }));
      const objects = (detector.detect(img).detections || []).map(d => {
        const c = d.categories[0] || {}, b = d.boundingBox || {};
        const cx = (b.originX + b.width / 2) / w, cy = (b.originY + b.height / 2) / h;
        const where = (cy < 0.33 ? "top " : cy > 0.66 ? "bottom " : "") + (cx < 0.33 ? "left" : cx > 0.66 ? "right" : "middle");
        return { name: c.categoryName || c.displayName, score: c.score, where: where.trim(), size: (b.width * b.height) / (w * h) };
      });
      return { labels, objects };
    },
    close() { try { classifier.close(); detector.close(); } catch (e) {} }
  };
}
