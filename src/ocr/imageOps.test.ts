import {
  adaptiveThreshold,
  findPaper,
  fitSize,
  grayToRgba,
  otsuThreshold,
  prepareForOcr,
  stretchContrast,
  threshold,
  toGray,
} from './imageOps';

const rgba = (...pixels: [number, number, number][]) =>
  new Uint8ClampedArray(pixels.flatMap(([r, g, b]) => [r, g, b, 255]));

describe('image operations', () => {
  it('fits the longest side to max, and upscales small photos at most 2×', () => {
    expect(fitSize(4000, 3000, 2000)).toEqual({ width: 2000, height: 1500 });
    expect(fitSize(1000, 3000, 2000)).toEqual({ width: 667, height: 2000 });
    expect(fitSize(500, 400, 2000)).toEqual({ width: 1000, height: 800 });
  });

  it('converts to gray', () => {
    expect([...toGray(rgba([255, 255, 255], [0, 0, 0], [255, 0, 0]))]).toEqual([255, 0, 76]);
  });

  it('stretches low contrast to the full range', () => {
    const gray = new Uint8ClampedArray([100, 110, 120, 130, 140, 150]);
    const out = stretchContrast(gray, 0);
    expect(out[0]).toBe(0);
    expect(out[5]).toBe(255);
  });

  it('finds a threshold between text and paper', () => {
    const gray = new Uint8ClampedArray([...Array(80).fill(220), ...Array(20).fill(40)]);
    const t = otsuThreshold(gray);
    expect(t).toBeGreaterThanOrEqual(40);
    expect(t).toBeLessThan(220);
    expect(new Set(threshold(gray, t))).toEqual(new Set([0, 255]));
  });

  it('runs the full pipeline and keeps the size', () => {
    const input = rgba([230, 225, 210], [40, 40, 50], [235, 230, 220], [30, 35, 30]);
    const out = prepareForOcr(input);
    expect(out.length).toBe(input.length);
    expect([out[0], out[4], out[8], out[12]]).toEqual([255, 0, 255, 0]);
    expect(grayToRgba(new Uint8ClampedArray([7]))).toEqual(new Uint8ClampedArray([7, 7, 7, 255]));
  });
});

describe('photo preprocessing', () => {
  /** A dark photo (60) with a bright paper (230) in the middle, and dark text (40) on the paper. */
  function photo(w: number, h: number) {
    const gray = new Uint8ClampedArray(w * h).fill(60);
    for (let y = 100; y < 300; y++) for (let x = 120; x < 280; x++) gray[y * w + x] = 230;
    for (let y = 180; y < 190; y++) for (let x = 150; x < 250; x++) gray[y * w + x] = 40;
    return gray;
  }

  it('finds the paper and fills in the text inside it', () => {
    const paper = findPaper(photo(400, 400), 400, 400);
    expect(paper).not.toBeNull();
    const { box, mask, cols, cell } = paper!;
    expect(box.x).toBeGreaterThanOrEqual(110);
    expect(box.x).toBeLessThanOrEqual(120);
    expect(box.x + box.width).toBeGreaterThanOrEqual(280);
    expect(box.x + box.width).toBeLessThanOrEqual(290);
    // The text area counts as paper, the dark table does not.
    expect(mask[Math.floor(185 / cell) * cols + Math.floor(200 / cell)]).toBe(1);
    expect(mask[Math.floor(20 / cell) * cols + Math.floor(20 / cell)]).toBe(0);
  });

  it('returns null when the photo is all paper', () => {
    expect(findPaper(new Uint8ClampedArray(200 * 200).fill(230), 200, 200)).toBeNull();
  });

  it('keeps faint text in a shadow with a local threshold', () => {
    // Left half lit (paper 230, text 170), right half in shadow (paper 120, text 80).
    const w = 200;
    const h = 60;
    const gray = new Uint8ClampedArray(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const shadow = x >= 100;
        const ink = y >= 25 && y < 35 && x % 20 < 6;
        gray[y * w + x] = shadow ? (ink ? 80 : 120) : ink ? 170 : 230;
      }
    const out = adaptiveThreshold(gray, w, h, 25);
    expect(out[30 * w + 2]).toBe(0); // faint ink, lit side
    expect(out[30 * w + 102]).toBe(0); // ink in shadow
    expect(out[10 * w + 50]).toBe(255); // lit paper
    expect(out[10 * w + 150]).toBe(255); // shaded paper
  });
});
