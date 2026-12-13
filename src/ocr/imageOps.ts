// Pure pixel operations on RGBA data (as in ImageData.data). No DOM, so they can be tested.

/** Scales (width, height) so the longest side is at most `max`. Never upscales by more than 2×. */
export function fitSize(
  width: number,
  height: number,
  max: number,
): { width: number; height: number } {
  const longest = Math.max(width, height);
  let scale = max / longest;
  if (scale > 2) scale = 2;
  if (longest * scale > max) scale = max / longest;
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** RGBA → one gray value per pixel (Rec. 601 luma). */
export function toGray(rgba: Uint8ClampedArray): Uint8ClampedArray {
  const gray = new Uint8ClampedArray(rgba.length / 4);
  for (let i = 0, j = 0; i < rgba.length; i += 4, j++) {
    gray[j] = 0.299 * rgba[i]! + 0.587 * rgba[i + 1]! + 0.114 * rgba[i + 2]!;
  }
  return gray;
}

/** Stretches contrast so the darkest 1 % becomes black and the lightest 1 % white. */
export function stretchContrast(gray: Uint8ClampedArray, clip = 0.01): Uint8ClampedArray {
  const hist = histogram(gray);
  const cut = Math.floor(gray.length * clip);
  let low = 0;
  for (let sum = 0; low < 255 && sum + hist[low]! <= cut; low++) sum += hist[low]!;
  let high = 255;
  for (let sum = 0; high > 0 && sum + hist[high]! <= cut; high--) sum += hist[high]!;
  if (high <= low) return gray.slice();
  const out = new Uint8ClampedArray(gray.length);
  const range = high - low;
  for (let i = 0; i < gray.length; i++) out[i] = ((gray[i]! - low) * 255) / range;
  return out;
}

export function histogram(gray: Uint8ClampedArray): number[] {
  const hist = new Array<number>(256).fill(0);
  for (let i = 0; i < gray.length; i++) hist[gray[i]!]!++;
  return hist;
}

/** Otsu's method: the threshold that best separates dark text from light paper. */
export function otsuThreshold(gray: Uint8ClampedArray): number {
  const hist = histogram(gray);
  const total = gray.length;
  let sumAll = 0;
  for (let t = 0; t < 256; t++) sumAll += t * hist[t]!;
  let sumBg = 0;
  let weightBg = 0;
  let best = 127;
  let bestVar = -1;
  for (let t = 0; t < 256; t++) {
    weightBg += hist[t]!;
    if (weightBg === 0) continue;
    const weightFg = total - weightBg;
    if (weightFg === 0) break;
    sumBg += t * hist[t]!;
    const meanBg = sumBg / weightBg;
    const meanFg = (sumAll - sumBg) / weightFg;
    const between = weightBg * weightFg * (meanBg - meanFg) ** 2;
    if (between > bestVar) {
      bestVar = between;
      best = t;
    }
  }
  return best;
}

/** Gray → black/white. */
export function threshold(gray: Uint8ClampedArray, t: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(gray.length);
  for (let i = 0; i < gray.length; i++) out[i] = gray[i]! > t ? 255 : 0;
  return out;
}

/** One gray value per pixel → RGBA (opaque). */
export function grayToRgba(gray: Uint8ClampedArray): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(gray.length * 4);
  for (let i = 0, j = 0; i < gray.length; i++, j += 4) {
    rgba[j] = rgba[j + 1] = rgba[j + 2] = gray[i]!;
    rgba[j + 3] = 255;
  }
  return rgba;
}

/** The full pipeline used before OCR: gray, contrast, threshold. */
export function prepareForOcr(rgba: Uint8ClampedArray): Uint8ClampedArray {
  const gray = stretchContrast(toGray(rgba));
  return grayToRgba(threshold(gray, otsuThreshold(gray)));
}

export type Box = { x: number; y: number; width: number; height: number };

export type PaperArea = {
  box: Box;
  /** Grid of `cols` × `rows` cells, each `cell` px: 1 = paper (holes such as text filled in). */
  mask: Uint8Array;
  cols: number;
  rows: number;
  cell: number;
};

/**
 * Finds the receipt paper in a photo: the largest connected clearly-bright area, with the
 * text inside it filled in. Works on a downscaled grid for speed. Null if no clear paper.
 */
export function findPaper(
  gray: Uint8ClampedArray,
  width: number,
  height: number,
): PaperArea | null {
  const cell = Math.max(1, Math.round(Math.max(width, height) / 400));
  const w = Math.floor(width / cell);
  const h = Math.floor(height / cell);
  if (w < 3 || h < 3) return null;
  const small = new Uint8ClampedArray(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) small[y * w + x] = gray[y * cell * width + x * cell]!;

  // Paper is among the brightest things in the photo: above Otsu, and close to the top 3 %.
  const hist = histogram(small);
  let p97 = 255;
  for (let sum = 0; p97 > 0 && sum + hist[p97]! <= small.length * 0.03; p97--) sum += hist[p97]!;
  const bright = Math.max(otsuThreshold(small), Math.round(p97 * 0.82), 110);

  const comp = new Int32Array(w * h).fill(-1);
  const queue = new Int32Array(w * h);
  const flood = (start: number, id: number, inside: (i: number) => boolean) => {
    let head = 0;
    let tail = 0;
    const visit = (n: number) => {
      if (comp[n] !== -1 || !inside(n)) return;
      comp[n] = id;
      queue[tail++] = n;
    };
    queue[tail++] = start;
    comp[start] = id;
    while (head < tail) {
      const p = queue[head++]!;
      const x = p % w;
      const y = (p - x) / w;
      if (x > 0) visit(p - 1);
      if (x < w - 1) visit(p + 1);
      if (y > 0) visit(p - w);
      if (y < h - 1) visit(p + w);
    }
    return tail;
  };

  let bestId = -1;
  let bestSize = 0;
  for (let i = 0; i < w * h; i++) {
    if (comp[i] !== -1 || small[i]! <= bright) continue;
    const size = flood(i, i, (n) => small[n]! > bright);
    if (size > bestSize) {
      bestSize = size;
      bestId = i;
    }
  }
  if (bestSize < w * h * 0.08) return null;

  // Fill holes (the text): everything not reachable from the border without crossing paper.
  const OUTSIDE = -2;
  const isPaper = (i: number) => comp[i] === bestId;
  for (let i = 0; i < w * h; i++) if (!isPaper(i)) comp[i] = -1;
  for (let x = 0; x < w; x++)
    for (const i of [x, (h - 1) * w + x]) if (comp[i] === -1) flood(i, OUTSIDE, (n) => !isPaper(n));
  for (let y = 0; y < h; y++)
    for (const i of [y * w, y * w + w - 1])
      if (comp[i] === -1) flood(i, OUTSIDE, (n) => !isPaper(n));

  // Grow the mask by one cell so text at the paper edge is kept.
  const base = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) base[i] = comp[i] === OUTSIDE ? 0 : 1;
  const mask = new Uint8Array(w * h);
  let minX = w,
    minY = h,
    maxX = 0,
    maxY = 0,
    area = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let on = 0;
      for (let dy = -1; dy <= 1 && !on; dy++)
        for (let dx = -1; dx <= 1 && !on; dx++) {
          const yy = y + dy,
            xx = x + dx;
          if (yy >= 0 && yy < h && xx >= 0 && xx < w && base[yy * w + xx]) on = 1;
        }
      if (!on) continue;
      mask[y * w + x] = 1;
      area++;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  if (area > w * h * 0.9) return null;
  const box = {
    x: minX * cell,
    y: minY * cell,
    width: Math.min(width, (maxX + 1) * cell) - minX * cell,
    height: Math.min(height, (maxY + 1) * cell) - minY * cell,
  };
  return { box, mask, cols: w, rows: h, cell };
}

/** Whitens everything outside the paper (in place). `rgba` covers `box` scaled by `scale`. */
export function whitenOutside(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  paper: PaperArea,
  scale: number,
): void {
  for (let y = 0; y < height; y++) {
    const gy = Math.min(paper.rows - 1, Math.floor((paper.box.y + y / scale) / paper.cell));
    for (let x = 0; x < width; x++) {
      const gx = Math.min(paper.cols - 1, Math.floor((paper.box.x + x / scale) / paper.cell));
      if (paper.mask[gy * paper.cols + gx]) continue;
      const i = (y * width + x) * 4;
      rgba[i] = rgba[i + 1] = rgba[i + 2] = 255;
    }
  }
}

/**
 * Local (adaptive) threshold, Bradley–Roth: a pixel is ink if it is clearly darker than the
 * average of its neighbourhood. Handles shadows, folds and faint thermal print far better
 * than one threshold for the whole image.
 */
export function adaptiveThreshold(
  gray: Uint8ClampedArray,
  width: number,
  height: number,
  windowSize = Math.max(15, Math.round(width / 24)),
  sensitivity = 0.15,
): Uint8ClampedArray {
  const w1 = width + 1;
  // Uint32 halves memory (important on iPhones) and is exact while 255 × pixels < 2³².
  const integral =
    width * height < 16_000_000
      ? new Uint32Array(w1 * (height + 1))
      : new Float64Array(w1 * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      row += gray[y * width + x]!;
      integral[(y + 1) * w1 + x + 1] = integral[y * w1 + x + 1]! + row;
    }
  }
  const half = Math.floor(windowSize / 2);
  const out = new Uint8ClampedArray(gray.length);
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - half);
    const y1 = Math.min(height, y + half + 1);
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - half);
      const x1 = Math.min(width, x + half + 1);
      const area = (x1 - x0) * (y1 - y0);
      const sum =
        integral[y1 * w1 + x1]! -
        integral[y0 * w1 + x1]! -
        integral[y1 * w1 + x0]! +
        integral[y0 * w1 + x0]!;
      out[y * width + x] = gray[y * width + x]! * area <= sum * (1 - sensitivity) ? 0 : 255;
    }
  }
  return out;
}

/** Photo pipeline: gray, contrast, local threshold. */
export function preparePhotoForOcr(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): Uint8ClampedArray {
  const gray = stretchContrast(toGray(rgba));
  return grayToRgba(adaptiveThreshold(gray, width, height));
}
