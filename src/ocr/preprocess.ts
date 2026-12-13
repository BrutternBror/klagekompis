import {
  findPaper,
  fitSize,
  preparePhotoForOcr,
  toGray,
  whitenOutside,
  type Box,
} from './imageOps';

/** Longest side of the small copy used to find the paper. */
const ANALYSIS_MAX_SIDE = 1000;
/** Receipt text reads best when the paper is about this wide. */
const OCR_TARGET_WIDTH = 1300;
/** Never make the OCR image taller than this (long receipts). Keeps memory down on phones. */
const OCR_MAX_SIDE = 2600;
/** Longest side for the stored receipt photo. */
export const STORED_MAX_SIDE = 1600;

/** Loads an image file, rotated according to its EXIF orientation. */
async function loadBitmap(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      // Older Safari: fall back to <img>, which also applies EXIF orientation.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

type Source = ImageBitmap | HTMLImageElement | HTMLCanvasElement;

function sourceSize(source: Source) {
  return 'naturalWidth' in source
    ? { width: source.naturalWidth, height: source.naturalHeight }
    : { width: source.width, height: source.height };
}

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas is not supported');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, width, height);
  return { canvas, ctx };
}

function drawScaled(source: Source, max: number) {
  const size = fitSize(sourceSize(source).width, sourceSize(source).height, max);
  const out = makeCanvas(size.width, size.height);
  out.ctx.drawImage(source, 0, 0, size.width, size.height);
  return out;
}

/** Draws only `box` of the source, scaled so the paper is about OCR_TARGET_WIDTH wide. */
function drawCrop(source: Source, box: Box) {
  // Measured on real photos: smaller saves little time but loses org/order numbers.
  const scale = Math.min(OCR_TARGET_WIDTH / box.width, 2.5, OCR_MAX_SIDE / box.height);
  const width = Math.round(box.width * scale);
  const height = Math.round(box.height * scale);
  const out = makeCanvas(width, height);
  out.ctx.drawImage(source, box.x, box.y, box.width, box.height, 0, 0, width, height);
  return { ...out, scale };
}

/** iOS Safari keeps canvas memory until the canvas is shrunk; do it as soon as we're done. */
function release(canvas: HTMLCanvasElement) {
  canvas.width = 0;
  canvas.height = 0;
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), type, quality),
  );
}

export type PreparedImage = {
  /** Black-and-white image for OCR. */
  ocrImage: Blob;
  /** Compressed JPEG kept as documentation. */
  storedImage: Blob;
};

/** Rotates, scales, makes gray, raises contrast and thresholds. Also makes a small JPEG to store. */
export async function prepareImage(file: Blob): Promise<PreparedImage> {
  const bitmap = await loadBitmap(file);

  const full = sourceSize(bitmap);

  // 1. Find the paper in a small copy, so a dark table or a hand doesn't disturb the threshold.
  const analysis = drawScaled(bitmap, ANALYSIS_MAX_SIDE);
  const { width: aw, height: ah } = analysis.canvas;
  const paper = findPaper(toGray(analysis.ctx.getImageData(0, 0, aw, ah).data), aw, ah);
  release(analysis.canvas);
  const toFull = full.width / aw;
  const box = paper
    ? {
        x: paper.box.x * toFull,
        y: paper.box.y * toFull,
        width: Math.min(full.width, paper.box.width * toFull),
        height: Math.min(full.height, paper.box.height * toFull),
      }
    : { x: 0, y: 0, width: full.width, height: full.height };

  // 2. Crop from the original (sharpest), scale for good text size, whiten what isn't paper,
  //    then threshold locally.
  const ocr = drawCrop(bitmap, box);
  const { width: ow, height: oh } = ocr.canvas;
  const data = ocr.ctx.getImageData(0, 0, ow, oh);
  if (paper) whitenOutside(data.data, ow, oh, paper, ocr.scale * toFull);
  data.data.set(preparePhotoForOcr(data.data, ow, oh));
  ocr.ctx.putImageData(data, 0, 0);
  const ocrImage = await canvasToBlob(ocr.canvas, 'image/png');
  release(ocr.canvas);

  const stored = drawScaled(bitmap, STORED_MAX_SIDE);
  const storedImage = await canvasToBlob(stored.canvas, 'image/jpeg', 0.7);
  release(stored.canvas);

  if ('close' in bitmap) bitmap.close();
  return { ocrImage, storedImage };
}
