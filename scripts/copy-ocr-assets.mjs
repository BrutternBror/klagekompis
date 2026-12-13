// Copies Tesseract.js worker, core and language data into public/tesseract/
// so OCR is served from our own site (no CDN calls). Runs before dev and build.
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const nm = (p) => join(root, 'node_modules', p);
const out = join(root, 'public', 'tesseract');
mkdirSync(out, { recursive: true });

const files = [
  [nm('tesseract.js/dist/worker.min.js'), 'worker.min.js'],
  // LSTM-only cores: the worker picks the one the device supports.
  [nm('tesseract.js-core/tesseract-core-lstm.wasm.js'), 'tesseract-core-lstm.wasm.js'],
  [nm('tesseract.js-core/tesseract-core-simd-lstm.wasm.js'), 'tesseract-core-simd-lstm.wasm.js'],
  [nm('tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js'), 'tesseract-core-relaxedsimd-lstm.wasm.js'],
  [nm('@tesseract.js-data/nor/4.0.0_best_int/nor.traineddata.gz'), 'nor.traineddata.gz'],
  [nm('@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz'), 'eng.traineddata.gz'],
];

for (const [from, name] of files) copyFileSync(from, join(out, name));
console.log(`Copied ${files.length} OCR files to public/tesseract/`);
