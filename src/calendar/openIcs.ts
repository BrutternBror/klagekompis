/** True on iPhone and iPad (iPadOS reports itself as a Mac, but has touch). */
export function isIos(nav: Pick<Navigator, 'userAgent' | 'maxTouchPoints'> = navigator): boolean {
  return (
    /iPad|iPhone|iPod/.test(nav.userAgent) ||
    (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1)
  );
}

/**
 * Hands an .ics file to the phone's calendar by downloading it.
 *
 * - iPhone: Safari asks «Vis» or «Last ned». «Vis» opens the calendar preview with
 *   «Legg til alle». (Opening the file as a data: address does nothing in Safari.)
 * - Android and PC: the file is downloaded. Tapping it opens the calendar app.
 */
export function openIcs(ics: string, fileName: string): void {
  const file = new File([ics], fileName, { type: 'text/calendar' });
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Safari reads the file after the click returns, so keep it around for a while.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
