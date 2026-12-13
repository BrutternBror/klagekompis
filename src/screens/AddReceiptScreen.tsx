import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { BackButton, BackLink } from '../components/BackLink';
import { addReceipt, type PurchaseInput, type ReceiptInput } from '../db/repo';
import { db } from '../db/db';
import { useLearned } from '../db/hooks';
import { rememberCorrections } from '../learning/corrections';
import { buildReadingReport, listCorrections, snapshot } from '../learning/report';
import { ReadingReport } from '../components/ReadingReport';
import { toIsoDate } from '../rules/deadline';
import { OUT_OF_SCOPE } from '../rules/scope';
import { ruleBasedReceiptParser } from '../parsers/receiptParser';
import type { ParsedReceipt } from '../parsers/types';
import { draftToInput, newItemDraft } from './receipt/draft';
import { parsedToDraft, type ReviewDraft } from './receipt/fromParsed';
import { OcrText, PickLines, ReadingProgress, ReceiptImage } from './receipt/PhotoReceipt';
import { ReceiptForm } from './receipt/ReceiptForm';

type Step =
  | { kind: 'choose' }
  | { kind: 'reading'; label: string; progress: number }
  | { kind: 'failed'; offline: boolean }
  | { kind: 'business'; reason: string; parsed: ParsedReceipt; image: Blob }
  | { kind: 'pick'; parsed: ParsedReceipt; image: Blob }
  | {
      kind: 'review';
      draft: ReviewDraft;
      image: Blob | null;
      total: number | null;
      /** The text OCR read, shown so the user can check it (null for manual entry). */
      rawText: string | null;
    }
  | { kind: 'saved'; corrections: string[]; report: string; to: string };

const MANUAL: Step = {
  kind: 'review',
  draft: {
    receipt: {
      storeName: '',
      purchaseDate: toIsoDate(new Date()),
      deliveryDate: '',
      orderNumber: '',
      storeOrgNumber: '',
    },
    items: [newItemDraft()],
    uncertain: new Set(),
    readStoreName: null,
    read: null,
  },
  image: null,
  total: null,
  rawText: null,
};

export function AddReceiptScreen() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>({ kind: 'choose' });
  // Each photo gets a run number. Going back or picking another photo starts a new run, and
  // results from an old run are ignored (so "Avbryt" really cancels).
  const run = useRef(0);
  const learned = useLearned();

  // Start loading the OCR in the background while the user finds the receipt.
  useEffect(() => {
    void import('../ocr/tesseract').then((m) => m.warmUpOcr());
  }, []);

  function backToChoice() {
    run.current++;
    setStep({ kind: 'choose' });
  }

  async function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const id = ++run.current;
    const current = () => id === run.current;
    setStep({ kind: 'reading', label: 'Gjør klar bildet …', progress: 0 });
    try {
      // Loaded on demand so the OCR code isn't part of the first page load.
      const [{ prepareImage }, { recognizeText }] = await Promise.all([
        import('../ocr/preprocess'),
        import('../ocr/tesseract'),
      ]);
      if (!current()) return;
      const { ocrImage, storedImage } = await prepareImage(file);
      if (!current()) return;
      const text = await recognizeText(ocrImage, (p) => {
        if (current()) setStep({ kind: 'reading', label: p.label, progress: p.progress });
      });
      if (!current()) return;
      const parsed = ruleBasedReceiptParser.parse(text);
      if (parsed.businessBuyer.detected) {
        const reason = parsed.businessBuyer.reason ?? '';
        setStep({ kind: 'business', reason, parsed, image: storedImage });
      } else {
        continueWith(parsed, storedImage);
      }
    } catch {
      if (current()) setStep({ kind: 'failed', offline: !navigator.onLine });
    }
  }

  function continueWith(parsed: ParsedReceipt, image: Blob) {
    if (parsed.items.length > 1) {
      setStep({ kind: 'pick', parsed, image });
    } else {
      const draft = parsedToDraft(
        parsed,
        parsed.items.length === 1 ? [0] : [],
        new Date(),
        learned,
      );
      setStep({ kind: 'review', draft, image, total: parsed.total.value, rawText: parsed.rawText });
    }
  }

  async function save(
    receipt: ReceiptInput,
    items: PurchaseInput[],
    review: Extract<Step, { kind: 'review' }>,
  ) {
    const { image, total, draft, rawText } = review;
    const receiptId = await addReceipt(
      {
        ...receipt,
        total: total ?? receipt.total,
        imageBlob: image,
        source: image ? 'photo' : 'manual',
      },
      items,
    );
    const saved = await db.purchases.where('receiptId').equals(receiptId).toArray();
    const only = saved.length === 1 ? saved[0] : undefined;
    const to = only?.id !== undefined ? `/vare/${only.id}` : '/';

    // Learning must never stop the receipt from being saved.
    await rememberCorrections({
      items,
      readStoreName: draft.readStoreName,
      savedStoreName: receipt.storeName,
    }).catch((err: unknown) => console.error(err));

    // Offer an error report only if the user changed what was shown (remembered corrections
    // that were already applied don't count). The report compares with what OCR read.
    const after = snapshot(receipt, items);
    const shownInput = draftToInput(draft.receipt, draft.items);
    const shown = snapshot(shownInput.receipt, shownInput.items);
    if (rawText !== null && draft.read && listCorrections(shown, after).length > 0) {
      const corrections = listCorrections(draft.read, after);
      setStep({
        kind: 'saved',
        corrections,
        report: buildReadingReport({ rawText, corrections }),
        to,
      });
      return;
    }
    navigate(to, { replace: true });
  }

  const back =
    step.kind === 'saved' ? null : step.kind === 'choose' ? (
      <BackLink to="/" label="Avbryt" />
    ) : (
      <BackButton label="Tilbake" onClick={backToChoice} />
    );

  return (
    <main className="screen">
      {back}
      {step.kind !== 'saved' && <h2>Legg til kvittering</h2>}

      {step.kind === 'choose' && <Choose onFile={handleFile} onManual={() => setStep(MANUAL)} />}

      {step.kind === 'reading' && (
        <div className="stack">
          <ReadingProgress label={step.label} progress={step.progress} />
          <button type="button" className="btn btn--secondary" onClick={backToChoice}>
            Avbryt
          </button>
        </div>
      )}

      {step.kind === 'failed' && (
        <div className="stack-lg">
          <p className="status status--error" role="alert">
            {step.offline
              ? 'Telefonen er uten nett. Første gang appen leser en kvittering, må den hente tekstgjenkjenningen (rundt 6 MB). Prøv igjen med nett, eller legg inn kvitteringen selv. Etterpå virker det også uten nett.'
              : 'Vi klarte ikke å lese bildet. Prøv et nytt bilde med godt lys, der hele kvitteringen er med, eller legg inn kvitteringen selv.'}
          </p>
          <Choose onFile={handleFile} onManual={() => setStep(MANUAL)} />
        </div>
      )}

      {step.kind === 'business' && (
        <div className="stack-lg">
          <div className="card card--warn" role="alert">
            <h3>Ser ut som et bedriftskjøp</h3>
            <p>{step.reason}</p>
            <p>
              Forbrukerkjøpsloven gjelder bare når en privatperson kjøper fra en butikk. Kjøper en
              bedrift, gjelder kjøpsloven, med andre regler og frister. Klagekompis kan ikke hjelpe
              med slike kjøp.
            </p>
          </div>
          <div className="stack">
            <button type="button" className="btn btn--secondary" onClick={() => navigate('/')}>
              Avbryt
            </button>
            <button
              type="button"
              className="text-button"
              onClick={() => continueWith(step.parsed, step.image)}
            >
              Det stemmer ikke, jeg kjøpte som privatperson
            </button>
          </div>
        </div>
      )}

      {step.kind === 'pick' && (
        <PickLines
          parsed={step.parsed}
          onDone={(picked) =>
            setStep({
              kind: 'review',
              draft: parsedToDraft(step.parsed, picked, new Date(), learned),
              image: step.image,
              total: step.parsed.total.value,
              rawText: step.parsed.rawText,
            })
          }
        />
      )}

      {step.kind === 'review' && (
        <>
          {step.image && (
            <button type="button" className="text-button" onClick={backToChoice}>
              Feil bilde? Velg et annet
            </button>
          )}
          {step.image && (
            <details className="disclosure">
              <summary>Vis bildet av kvitteringen</summary>
              <div className="disclosure__body">
                <ReceiptImage blob={step.image} alt="Bildet av kvitteringen" />
              </div>
            </details>
          )}
          {step.rawText !== null && <OcrText text={step.rawText} />}
          <ReceiptForm
            initialReceipt={step.draft.receipt}
            initialItems={step.draft.items}
            uncertain={step.draft.uncertain}
            allowMultipleItems
            submitLabel="Lagre"
            onSubmit={(receipt, items) => save(receipt, items, step)}
          />
        </>
      )}

      {step.kind === 'saved' && (
        <ReadingReport
          corrections={step.corrections}
          report={step.report}
          onDone={() => navigate(step.to, { replace: true })}
        />
      )}

      {step.kind === 'choose' && (
        <details className="disclosure">
          <summary>Hva kan jeg ikke legge inn?</summary>
          <div className="disclosure__body">
            <p className="small muted">
              Klagekompis hjelper bare med varer kjøpt fra norske butikker og nettbutikker.
            </p>
            <ul className="list">
              {OUT_OF_SCOPE.map((x) => (
                <li key={x.id}>
                  <strong>{x.label}.</strong> {x.explanation}
                </li>
              ))}
            </ul>
          </div>
        </details>
      )}
    </main>
  );
}

function Choose({
  onFile,
  onManual,
}: {
  onFile: (e: ChangeEvent<HTMLInputElement>) => void;
  onManual: () => void;
}) {
  return (
    <div className="stack">
      <label className="choice choice--primary">
        <CameraIcon />
        <span>
          <span className="choice__title">Ta bilde av kvitteringen</span>
          <span className="choice__sub">Vi leser butikk, dato og varer for deg</span>
        </span>
        <input
          type="file"
          accept="image/*"
          capture="environment"
          className="visually-hidden"
          onChange={onFile}
        />
      </label>
      <label className="choice">
        <ImageIcon />
        <span>
          <span className="choice__title">Velg bilde</span>
          <span className="choice__sub">Fra bilder eller skjermbilde av e-postkvittering</span>
        </span>
        <input type="file" accept="image/*" className="visually-hidden" onChange={onFile} />
      </label>
      <button type="button" className="choice" onClick={onManual}>
        <PenIcon />
        <span>
          <span className="choice__title">Legg inn selv</span>
          <span className="choice__sub">Skriv inn butikk, dato og vare</span>
        </span>
      </button>
    </div>
  );
}

const iconProps = {
  className: 'choice__icon',
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};
function CameraIcon() {
  return (
    <svg {...iconProps}>
      <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}
function ImageIcon() {
  return (
    <svg {...iconProps}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="9" cy="10" r="1.8" />
      <path d="m21 16-5-5-9 9" />
    </svg>
  );
}
function PenIcon() {
  return (
    <svg {...iconProps}>
      <path d="M4 20h4L19 9l-4-4L4 16z" />
      <path d="m13.5 6.5 4 4" />
    </svg>
  );
}
