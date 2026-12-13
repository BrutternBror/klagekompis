import { copyText, findPlaceholders, MAILTO_MAX_LENGTH, mailtoLink } from './share';

describe('mailtoLink', () => {
  it('encodes subject and body with CRLF line breaks', () => {
    const { href, includesBody } = mailtoLink(
      'Reklamasjon på sko & sokker',
      'Hei,\n\nDen er ødelagt.',
    );
    expect(includesBody).toBe(true);
    expect(href).toBe(
      'mailto:?subject=Reklamasjon%20p%C3%A5%20sko%20%26%20sokker&body=Hei%2C%0D%0A%0D%0ADen%20er%20%C3%B8delagt.',
    );
  });

  it('can include a recipient', () => {
    expect(mailtoLink('A', 'B', 'kundeservice@butikk.no').href).toMatch(
      /^mailto:kundeservice%40butikk\.no\?/,
    );
  });

  it('drops the body when the link would be too long', () => {
    const { href, includesBody } = mailtoLink('Emne', 'ø'.repeat(400));
    expect(includesBody).toBe(false);
    expect(href).toBe('mailto:?subject=Emne');
    expect(href.length).toBeLessThanOrEqual(MAILTO_MAX_LENGTH);
  });
});

describe('findPlaceholders', () => {
  it('finds each placeholder once', () => {
    expect(
      findPlaceholders('Ordre [ORDRENUMMER]. Oppdaget [DATO]. [DATO]. Hilsen [DITT NAVN]'),
    ).toEqual(['[ORDRENUMMER]', '[DATO]', '[DITT NAVN]']);
    expect(findPlaceholders('Ingen her')).toEqual([]);
  });
});

describe('copyText', () => {
  it('falls back to selecting text when there is no clipboard API', async () => {
    const exec = vi.fn(() => true);
    document.execCommand = exec;
    expect(await copyText('hei')).toBe(true);
    expect(exec).toHaveBeenCalledWith('copy');
    expect(document.querySelector('textarea')).toBeNull();
  });
});
