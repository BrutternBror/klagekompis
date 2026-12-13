import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { CATEGORIES, CATEGORY_IDS } from '../../rules/categories';
import { suggestWithLearning } from '../../learning/corrections';
import { useLearned } from '../../db/hooks';
import { computeDeadline, toIsoDate } from '../../rules/deadline';
import type { Pronoun } from '../../rules/types';
import { formatDateNo, parseNok } from '../../lib/format';
import { KNOWN_STORES } from '../../parsers/stores';
import type { PurchaseInput, ReceiptInput } from '../../db/repo';
import {
  draftToInput,
  newItemDraft,
  validateDraft,
  type DraftErrors,
  type ItemDraft,
  type ReceiptDraft,
} from './draft';

const PRONOUN_LABELS: Record<Pronoun, string> = {
  den: '«Den» – f.eks. en PC',
  det: '«Det» – f.eks. et nettbrett',
  de: '«De» – par eller flere, f.eks. sko',
};

/** Optional receipt fields are tucked away; opened automatically if one has an error. */
const OPTIONAL_FIELDS = ['deliveryDate', 'orderNumber', 'storeOrgNumber'] as const;

type Props = {
  initialReceipt: ReceiptDraft;
  initialItems: ItemDraft[];
  allowMultipleItems: boolean;
  submitLabel: string;
  onSubmit: (receipt: ReceiptInput, items: PurchaseInput[]) => Promise<void>;
  /** Fields read from a photo that the user should check ("storeName", "items.0.price" …). */
  uncertain?: ReadonlySet<string>;
};

export function ReceiptForm({
  initialReceipt,
  initialItems,
  allowMultipleItems,
  submitLabel,
  onSubmit,
  uncertain,
}: Props) {
  const [receipt, setReceipt] = useState(initialReceipt);
  const [items, setItems] = useState(initialItems);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const errorCount = Object.keys(errors).length;
  const [showMore, setShowMore] = useState(
    OPTIONAL_FIELDS.some((f) => initialReceipt[f].trim() !== ''),
  );
  const uid = useId();
  const learned = useLearned();
  const todayIso = toIsoDate(new Date());
  // Uncertain fields, keyed by item key (not index) so removing an item keeps the marks right.
  const [unsure, setUnsure] = useState<Set<string>>(() => {
    const set = new Set<string>();
    for (const name of uncertain ?? []) {
      const m = /^items\.(\d+)\.(\w+)$/.exec(name);
      const item = m ? initialItems[Number(m[1])] : undefined;
      set.add(m ? (item ? `${item.key}.${m[2]}` : '') : name);
    }
    set.delete('');
    return set;
  });
  const markChecked = (key: string) =>
    setUnsure((set) => {
      if (!set.has(key)) return set;
      const next = new Set(set);
      next.delete(key);
      return next;
    });

  const setField = (field: keyof ReceiptDraft, value: string) => {
    markChecked(field);
    setReceipt((r) => ({ ...r, [field]: value }));
  };

  const updateItem = (key: string, patch: Partial<ItemDraft>) => {
    if (patch.name !== undefined) markChecked(`${key}.name`);
    if (patch.price !== undefined) markChecked(`${key}.price`);
    setItems((list) =>
      list.map((item) => {
        if (item.key !== key) return item;
        const next = { ...item, ...patch };
        if (patch.name !== undefined) {
          const suggestion = suggestWithLearning(patch.name, learned);
          if (!next.categoryTouched) next.category = suggestion.category;
          if (!next.pronounTouched) next.pronoun = suggestion.pronoun;
        }
        return next;
      }),
    );
  };

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const found = validateDraft(receipt, items);
    setErrors(found);
    if (OPTIONAL_FIELDS.some((f) => found[f])) setShowMore(true);
    const count = Object.keys(found).length;
    if (count > 0) {
      // The button is at the bottom; the field with the error may be far above it on a phone.
      setSaveError(null);
      requestAnimationFrame(() => {
        const first = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
        first?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
        first?.focus({ preventScroll: true });
      });
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const input = draftToInput(receipt, items);
      await onSubmit(input.receipt, input.items);
    } catch (err) {
      console.error(err);
      const name = err && typeof err === 'object' && 'name' in err ? String(err.name) : '';
      const kind = name && name !== 'Error' ? ` (${name})` : '';
      setSaveError(`Noe gikk galt da vi skulle lagre${kind}. Prøv igjen.`);
      setSaving(false);
    }
  }

  const field = (
    name: string,
    label: string,
    input: (props: InputProps) => ReactNode,
    unsureKey: string = name,
  ) => (
    <Field
      uid={uid}
      name={name}
      label={label}
      error={errors[name]}
      uncertain={unsure.has(unsureKey)}
      input={input}
    />
  );

  return (
    <form ref={formRef} className="stack-lg" onSubmit={handleSubmit} noValidate>
      {unsure.size > 0 && (
        <p className="status status--warn">
          Vi er usikre på feltene som er markert med gult. Sjekk dem mot kvitteringen.
        </p>
      )}

      {items.map((item, i) => (
        <div className="card" key={item.key} style={{ gap: 14 }}>
          {items.length > 1 && <span className="label-caps">Vare {i + 1}</span>}
          {field(
            `items.${i}.name`,
            'Hva har du kjøpt?',
            (p) => (
              <input
                {...p}
                autoComplete="off"
                placeholder="F.eks. iPhone 15 eller løpesko"
                value={item.name}
                onChange={(e) => updateItem(item.key, { name: e.target.value })}
              />
            ),
            `${item.key}.name`,
          )}
          {field(
            `items.${i}.price`,
            'Pris (valgfritt)',
            (p) => (
              <input
                {...p}
                inputMode="decimal"
                autoComplete="off"
                placeholder="kr"
                value={item.price}
                onChange={(e) => updateItem(item.key, { price: e.target.value })}
              />
            ),
            `${item.key}.price`,
          )}
          <CategorySummary
            uid={`${uid}-${item.key}`}
            item={item}
            receipt={receipt}
            onChange={(patch) => updateItem(item.key, patch)}
          />
          {items.length > 1 && (
            <button
              type="button"
              className="text-button text-button--danger"
              onClick={() => setItems((list) => list.filter((x) => x.key !== item.key))}
            >
              Fjern denne varen
            </button>
          )}
        </div>
      ))}

      {allowMultipleItems && (
        <button
          type="button"
          className="text-button"
          onClick={() => setItems((list) => [...list, newItemDraft()])}
        >
          + Flere varer på samme kvittering
        </button>
      )}

      <div className="card" style={{ gap: 14 }}>
        {field('storeName', 'Butikk', (p) => (
          <>
            <input
              {...p}
              list={`${uid}-stores`}
              autoComplete="off"
              value={receipt.storeName}
              onChange={(e) => setField('storeName', e.target.value)}
            />
            <datalist id={`${uid}-stores`}>
              {KNOWN_STORES.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </>
        ))}
        {field('purchaseDate', 'Kjøpsdato', (p) => (
          <input
            {...p}
            type="date"
            max={todayIso}
            value={receipt.purchaseDate}
            onChange={(e) => setField('purchaseDate', e.target.value)}
          />
        ))}

        <details
          className="disclosure"
          open={showMore}
          onToggle={(e) => setShowMore(e.currentTarget.open)}
        >
          <summary>Flere detaljer (valgfritt)</summary>
          <div className="disclosure__body">
            {field('deliveryDate', 'Leveringsdato, hvis du fikk varen senere', (p) => (
              <input
                {...p}
                type="date"
                min={receipt.purchaseDate || undefined}
                max={todayIso}
                value={receipt.deliveryDate}
                onChange={(e) => setField('deliveryDate', e.target.value)}
              />
            ))}
            {field('orderNumber', 'Ordrenummer', (p) => (
              <input
                {...p}
                autoComplete="off"
                value={receipt.orderNumber}
                onChange={(e) => setField('orderNumber', e.target.value)}
              />
            ))}
            {field('storeOrgNumber', 'Butikkens org.nr.', (p) => (
              <input
                {...p}
                inputMode="numeric"
                autoComplete="off"
                value={receipt.storeOrgNumber}
                onChange={(e) => setField('storeOrgNumber', e.target.value)}
              />
            ))}
          </div>
        </details>
      </div>

      {errorCount > 0 && (
        <p className="status status--error" role="alert">
          {errorCount === 1
            ? 'Ett felt må rettes før vi kan lagre. Det er merket med rødt.'
            : `${errorCount} felt må rettes før vi kan lagre. De er merket med rødt.`}
        </p>
      )}
      {saveError && (
        <p className="status status--error" role="alert">
          {saveError}
        </p>
      )}

      <button type="submit" className="btn" disabled={saving}>
        {saving ? 'Lagrer …' : submitLabel}
      </button>
    </form>
  );
}

type InputProps = {
  id: string;
  'aria-invalid'?: true;
  'aria-describedby'?: string;
};

function Field({
  uid,
  name,
  label,
  error,
  uncertain,
  input,
}: {
  uid: string;
  name: string;
  label: string;
  error: string | undefined;
  uncertain: boolean;
  input: (props: InputProps) => ReactNode;
}) {
  const id = `${uid}-${name}`;
  const describedBy = error ? `${id}-error` : uncertain ? `${id}-check` : undefined;
  return (
    <div className={`field${uncertain && !error ? ' field--uncertain' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {input({
        id,
        ...(error ? { 'aria-invalid': true } : {}),
        ...(describedBy ? { 'aria-describedby': describedBy } : {}),
      })}
      {uncertain && !error && (
        <span id={`${id}-check`} className="field__check">
          Sjekk at dette stemmer
        </span>
      )}
      {error && (
        <span id={`${id}-error`} className="field__error">
          {error}
        </span>
      )}
    </div>
  );
}

/** One line: "Mobiltelefon · 5 år, til 15.08.2030 – Endre". Opens category and pronoun choices. */
function CategorySummary({
  uid,
  item,
  receipt,
  onChange,
}: {
  uid: string;
  item: ItemDraft;
  receipt: ReceiptDraft;
  onChange: (patch: Partial<ItemDraft>) => void;
}) {
  const [editing, setEditing] = useState(false);
  if (!item.name.trim() && !editing) return null;
  const deadline = deadlineText(item, receipt);
  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="summary-row" aria-live="polite">
        <span>
          <strong>{CATEGORIES[item.category].label}</strong>
          {deadline && <> · {deadline}</>}
        </span>
        <button
          type="button"
          className="text-button"
          aria-expanded={editing}
          onClick={() => setEditing((v) => !v)}
        >
          {editing ? 'Ferdig' : 'Endre'}
        </button>
      </div>
      {editing && (
        <>
          <div className="field">
            <label htmlFor={`${uid}-category`}>Type vare</label>
            <select
              id={`${uid}-category`}
              value={item.category}
              onChange={(e) =>
                onChange({
                  category: e.target.value as ItemDraft['category'],
                  categoryTouched: true,
                })
              }
            >
              {CATEGORY_IDS.map((id) => (
                <option key={id} value={id}>
                  {CATEGORIES[id].label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor={`${uid}-pronoun`}>I brevet omtales varen som</label>
            <select
              id={`${uid}-pronoun`}
              value={item.pronoun}
              onChange={(e) =>
                onChange({ pronoun: e.target.value as Pronoun, pronounTouched: true })
              }
            >
              {(Object.keys(PRONOUN_LABELS) as Pronoun[]).map((pr) => (
                <option key={pr} value={pr}>
                  {PRONOUN_LABELS[pr]}
                </option>
              ))}
            </select>
          </div>
        </>
      )}
    </div>
  );
}

function deadlineText(item: ItemDraft, receipt: ReceiptDraft): string | null {
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  if (!iso.test(receipt.purchaseDate)) return null;
  try {
    const d = computeDeadline({
      purchaseDate: receipt.purchaseDate,
      deliveryDate: iso.test(receipt.deliveryDate) ? receipt.deliveryDate : null,
      category: item.category,
      price: item.price.trim() ? parseNok(item.price) : null,
    });
    if (d.certainty === 'usikker') return `minst 2 år, kanskje 5`;
    return `${d.years} år, til ${formatDateNo(d.deadline)}`;
  } catch {
    return null;
  }
}
