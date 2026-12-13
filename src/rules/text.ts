/** Replaces {token} in text. Throws if a token has no value, so templates can't ship with gaps. */
export function fillTokens(text: string, vars: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (_, key: string) => {
    const value = vars[key];
    if (value === undefined) throw new Error(`Missing value for {${key}}`);
    return value;
  });
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** ISO date (yyyy-mm-dd) → dd.mm.yyyy */
export function formatDateNo(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}

export function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}
