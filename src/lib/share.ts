/**
 * Longest mailto: link we create. iOS Mail and Gmail handle much more, but some Android
 * apps and older browsers cut long links. Above this we copy the text and open with only
 * the subject (chapter 9).
 */
export const MAILTO_MAX_LENGTH = 1800;

export type MailLink = {
  href: string;
  /** False when the body was too long: copy the text first, then open the link. */
  includesBody: boolean;
};

/** Builds a mailto: link with subject and body. Line breaks become CRLF, as RFC 6068 wants. */
export function mailtoLink(subject: string, body: string, to = ''): MailLink {
  const enc = (s: string) => encodeURIComponent(s.replace(/\r?\n/g, '\r\n'));
  // Keep "@" readable: some mail apps don't decode "%40" in the address.
  const address = encodeURIComponent(to.trim()).replace(/%40/g, '@');
  const base = `mailto:${address}?subject=${enc(subject)}`;
  const full = `${base}&body=${enc(body)}`;
  return full.length <= MAILTO_MAX_LENGTH
    ? { href: full, includesBody: true }
    : { href: base, includesBody: false };
}

/**
 * Copies text. Uses the clipboard API on https; on a plain http address (testing over Wi-Fi)
 * falls back to selecting a hidden text field, which also works in Safari on iPhone.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the old way.
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.top = '0';
  area.style.opacity = '0';
  document.body.appendChild(area);
  try {
    area.focus();
    area.select();
    area.setSelectionRange(0, text.length);
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    area.remove();
  }
}

/** Placeholders like [DATO] still left in a letter. */
export function findPlaceholders(text: string): string[] {
  return [...new Set(text.match(/\[[A-ZÆØÅ ]+\]/g) ?? [])];
}
