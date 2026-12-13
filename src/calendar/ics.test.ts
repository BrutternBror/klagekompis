import { describe, expect, it } from 'vitest';
import { buildIcs, deadlineEvents, escapeText, foldLine, followUpEvent, icsFileName } from './ics';
import { isIos } from './openIcs';

const today = new Date(2026, 11, 13); // 13.12.2026

describe('escapeText', () => {
  it('escapes commas, semicolons, backslashes and line breaks', () => {
    expect(escapeText('a, b; c\\d\ne')).toBe('a\\, b\\; c\\\\d\\ne');
  });
});

describe('foldLine', () => {
  it('leaves short lines alone', () => {
    expect(foldLine('SUMMARY:Kort')).toBe('SUMMARY:Kort');
  });

  it('keeps every line at 75 bytes or less, counting æøå as two bytes', () => {
    const line = 'DESCRIPTION:' + 'æøå '.repeat(60);
    const folded = foldLine(line);
    const enc = new TextEncoder();
    for (const part of folded.split('\r\n'))
      expect(enc.encode(part).length).toBeLessThanOrEqual(75);
    expect(
      folded
        .split('\r\n')
        .map((p, i) => (i === 0 ? p : p.slice(1)))
        .join(''),
    ).toBe(line);
  });
});

describe('deadlineEvents', () => {
  const input = {
    purchaseId: 7,
    itemName: 'iPhone 15',
    storeName: 'Elkjøp',
    deadline: '2029-08-15',
    uncertain: false,
  };

  it('makes reminders 90, 30 and 7 days before the deadline', () => {
    const events = deadlineEvents(input, today);
    expect(events.map((e) => e.date)).toEqual(['2029-05-17', '2029-07-16', '2029-08-08']);
    expect(events[0]?.title).toBe('Reklamasjonsfrist for iPhone 15 går ut 15.08.2029');
    expect(new Set(events.map((e) => e.uid)).size).toBe(3);
  });

  it('leaves out reminders that have passed', () => {
    const events = deadlineEvents({ ...input, deadline: '2027-01-20' }, today);
    expect(events.map((e) => e.date)).toEqual(['2026-12-21', '2027-01-13']);
  });

  it('reminds on the deadline day when all reminders have passed', () => {
    const events = deadlineEvents({ ...input, deadline: '2026-12-16' }, today);
    expect(events).toHaveLength(1);
    expect(events[0]?.date).toBe('2026-12-16');
    expect(events[0]?.title).toContain('går ut i dag');
  });

  it('makes nothing when the deadline has passed', () => {
    expect(deadlineEvents({ ...input, deadline: '2026-12-01' }, today)).toEqual([]);
  });

  it('says so when the deadline is uncertain', () => {
    const [e] = deadlineEvents({ ...input, uncertain: true }, today);
    expect(e?.description).toContain('usikkert');
  });
});

describe('followUpEvent', () => {
  it('asks if the store has replied', () => {
    const e = followUpEvent({
      complaintId: 3,
      itemName: 'Sofa',
      storeName: 'IKEA',
      followUpAt: '2026-12-27',
    });
    expect(e.title).toBe('Har IKEA svart på klagen om Sofa?');
    expect(e.date).toBe('2026-12-27');
  });
});

describe('buildIcs', () => {
  const ics = buildIcs(
    deadlineEvents(
      {
        purchaseId: 1,
        itemName: 'TV, 55"',
        storeName: 'Power',
        deadline: '2031-03-01',
        uncertain: false,
      },
      today,
    ),
    new Date(Date.UTC(2026, 11, 13, 10, 0, 0)),
  );

  it('is a valid calendar with CRLF line endings', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/\n/);
  });

  it('has all-day events with an alarm at 09:00', () => {
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(3);
    expect(ics).toContain('DTSTART;VALUE=DATE:20301201');
    expect(ics).toContain('DTEND;VALUE=DATE:20301202');
    expect(ics.match(/TRIGGER:PT9H/g)).toHaveLength(3);
    expect(ics).toContain('DTSTAMP:20261213T100000Z');
  });

  it('escapes the item name', () => {
    expect(ics).toContain('SUMMARY:Reklamasjonsfrist for TV\\, 55" går ut 01.03.2031');
  });
});

describe('icsFileName', () => {
  it('makes a safe file name', () => {
    expect(icsFileName('frist', 'Sofa «Søderhamn» 3-seter')).toBe(
      'frist-sofa-soderhamn-3-seter.ics',
    );
    expect(icsFileName('frist', '???')).toBe('frist.ics');
  });
});

describe('isIos', () => {
  it('recognises iPhone and iPad', () => {
    expect(
      isIos({
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)',
        maxTouchPoints: 5,
      }),
    ).toBe(true);
    expect(
      isIos({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', maxTouchPoints: 5 }),
    ).toBe(true);
    expect(
      isIos({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', maxTouchPoints: 0 }),
    ).toBe(false);
    expect(isIos({ userAgent: 'Mozilla/5.0 (Linux; Android 14)', maxTouchPoints: 5 })).toBe(false);
  });
});
