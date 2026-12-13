import { useCallback, useRef, useState } from 'react';
import { copyText } from '../../lib/share';
import { formatNok } from '../../lib/format';
import type { ParsedReceipt } from '../../parsers/types';

/** Shows a stored photo from a Blob, and frees the object URL when done. */
export function ReceiptImage({ blob, alt }: { blob: Blob; alt: string }) {
  // A ref callback with cleanup: each attach gets its own URL, freed when detached.
  const attach = useCallback(
    (img: HTMLImageElement | null) => {
      if (!img) return;
      const url = URL.createObjectURL(blob);
      img.src = url;
      return () => URL.revokeObjectURL(url);
    },
    [blob],
  );
  return <img className="receipt-thumb" ref={attach} alt={alt} />;
}

export function ReadingProgress({ label, progress }: { label: string; progress: number }) {
  const percent = Math.round(Math.max(0, Math.min(1, progress)) * 100);
  return (
    <div className="card stack" aria-live="polite">
      <p style={{ fontWeight: 700 }}>{label}</p>
      <div
        className="progress"
        role="progressbar"
        aria-label="Fremdrift"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div className="progress__fill" style={{ width: `${percent}%` }} />
      </div>
      <p className="small muted">
        Teksten leses her på telefonen. Bildet sendes ikke noe sted. Første gang tar det litt lengre
        tid, fordi språkdata må lastes.
      </p>
    </div>
  );
}

/** "Which lines are items?" Lines with high confidence start checked. */
export function PickLines({
  parsed,
  onDone,
}: {
  parsed: ParsedReceipt;
  onDone: (picked: number[]) => void;
}) {
  const [picked, setPicked] = useState<Set<number>>(
    () => new Set(parsed.items.flatMap((item, i) => (item.confidence === 'high' ? [i] : []))),
  );
  const toggle = (i: number) =>
    setPicked((set) => {
      const next = new Set(set);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  return (
    <div className="stack-lg">
      <div className="stack">
        <h3>Hvilke varer vil du lagre?</h3>
        <p className="small muted">
          Kryss av for varene du vil holde styr på. Du kan rette navn og pris på neste side.
        </p>
      </div>
      <fieldset className="card" style={{ gap: 0, padding: '6px 14px' }}>
        <legend className="visually-hidden">Varer på kvitteringen</legend>
        {parsed.items.map((item, i) => (
          <label className="line-pick" key={i}>
            <input type="checkbox" checked={picked.has(i)} onChange={() => toggle(i)} />
            <span className="line-pick__name">{item.name}</span>
            <span className="line-pick__price">{formatNok(item.price)}</span>
          </label>
        ))}
      </fieldset>
      <button
        type="button"
        className="btn"
        onClick={() => onDone([...picked].sort((a, b) => a - b))}
      >
        {picked.size === 0 ? 'Fortsett uten varer herfra' : 'Fortsett'}
      </button>
    </div>
  );
}

/**
 * "Se teksten appen leste": the raw OCR text, so the user can see what was read and copy it
 * (e.g. to report a misread). Uses a read-only textarea, which is easy to select on phones.
 */
export function OcrText({ text }: { text: string }) {
  const area = useRef<HTMLTextAreaElement>(null);
  const [copied, setCopied] = useState(false);

  async function copy() {
    const ok = await copyText(text);
    if (!ok) area.current?.select();
    setCopied(ok);
  }

  return (
    <details className="disclosure">
      <summary>Se teksten appen leste</summary>
      <div className="disclosure__body">
        <p className="small muted">
          Dette er teksten tekstgjenkjenningen fant i bildet. Er noe lest feil, kan du rette det i
          skjemaet under.
        </p>
        <textarea
          ref={area}
          className="ocr-text"
          readOnly
          value={text.trim() || '(Ingen tekst funnet)'}
          aria-label="Teksten appen leste"
          rows={10}
        />
        <button type="button" className="btn btn--secondary btn--small" onClick={copy}>
          {copied ? 'Kopiert' : 'Kopier teksten'}
        </button>
      </div>
    </details>
  );
}
