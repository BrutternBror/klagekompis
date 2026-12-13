import { createWorker, PSM, type Worker } from 'tesseract.js';

/** All OCR files are served from our own site (public/tesseract/), never from a CDN. */
function assetUrl(path: string): string {
  return new URL(`${import.meta.env.BASE_URL}tesseract/${path}`, window.location.href).href;
}

export type OcrProgress = { label: string; progress: number };
type ProgressHandler = (p: OcrProgress) => void;

const STATUS_LABELS: Record<string, string> = {
  'loading tesseract core': 'Starter tekstgjenkjenning …',
  'initializing tesseract': 'Starter tekstgjenkjenning …',
  'loading language traineddata': 'Henter norsk språkdata …',
  'initializing api': 'Gjør klar …',
  'recognizing text': 'Leser kvitteringen …',
};

let current: ProgressHandler | null = null;
let workerPromise: Promise<Worker> | null = null;

async function makeWorker(lang: 'nor' | 'eng'): Promise<Worker> {
  const worker = await createWorker(lang, 1, {
    workerPath: assetUrl('worker.min.js'),
    // Start the worker from its real address, not a blob: address. Safari doesn't let the
    // service worker answer requests from blob workers, so OCR would fail in flight mode.
    workerBlobURL: false,
    corePath: assetUrl(''),
    langPath: assetUrl(''),
    gzip: true,
    logger: (m: { status: string; progress: number }) => {
      current?.({ label: STATUS_LABELS[m.status] ?? 'Leser kvitteringen …', progress: m.progress });
    },
  });
  await worker.setParameters({
    // AUTO handles receipts with two columns (e.g. address left, date right) much better
    // than SINGLE_COLUMN, which dropped the date on a real Power receipt.
    tessedit_pageseg_mode: PSM.AUTO,
    preserve_interword_spaces: '1',
  });
  return worker;
}

/** One worker for the whole session, reused between photos. Falls back to English data. */
function getWorker(): Promise<Worker> {
  workerPromise ??= makeWorker('nor').catch(() => makeWorker('eng'));
  workerPromise.catch(() => {
    workerPromise = null;
  });
  return workerPromise;
}

/**
 * Starts loading the OCR program and Norwegian data in the background (several MB, and slow
 * to start on phones). Called when the user opens "Legg til kvittering", so it is ready by
 * the time the photo is taken. Safe to call many times.
 */
export function warmUpOcr(): void {
  if (typeof Worker === 'undefined') return; // e.g. tests
  getWorker().catch(() => {
    // Ignored here; recognizeText reports errors when it is actually used.
  });
}

/** Reads the text in an image. Runs in a Web Worker so the screen doesn't freeze. */
export async function recognizeText(image: Blob, onProgress?: ProgressHandler): Promise<string> {
  current = onProgress ?? null;
  try {
    const worker = await getWorker();
    const { data } = await worker.recognize(image);
    return data.text;
  } finally {
    current = null;
  }
}
