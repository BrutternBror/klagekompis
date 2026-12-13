/**
 * Extracts paragraph numbers cited with § or §§ from a text.
 * "§§ 29 og 30" → ['29', '30'], "§ 18 a" → ['18 a'], "§ 27 annet ledd" → ['27'].
 */
export function extractSections(text: string): string[] {
  const item = String.raw`\d+(?:\s?[a-z](?!\p{L}))?`;
  const re = new RegExp(String.raw`§§?\s*(${item}(?:\s*(?:,|og|–|-)\s*${item})*)`, 'gu');
  const found: string[] = [];
  for (const match of text.matchAll(re)) {
    const group = match[1] ?? '';
    for (const part of group.split(/\s*(?:,|og|–|-)\s*/)) {
      const normalized = part.trim().replace(/^(\d+)\s?([a-z])$/, '$1 $2');
      if (normalized) found.push(normalized);
    }
  }
  return found;
}

/** ['27'] → "§ 27", ['29', '30'] → "§§ 29 og 30", ['18', '29', '30'] → "§§ 18, 29 og 30". */
export function formatSections(sections: string[]): string {
  const unique = [...new Set(sections)];
  if (unique.length === 0) return '';
  if (unique.length === 1) return `§ ${unique[0]}`;
  const last = unique[unique.length - 1];
  return `§§ ${unique.slice(0, -1).join(', ')} og ${last}`;
}
