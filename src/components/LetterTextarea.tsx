import { useLayoutEffect, useRef } from 'react';

/**
 * The letter text, editable. Grows with its content so the page scrolls, not a small box
 * inside the page (hard to use on a phone).
 */
export function LetterTextarea({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 4}px`;
  }, [value]);
  return (
    <textarea
      ref={ref}
      id={id}
      className="letter"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}
