import { fmtDay, humanDay, tripRange, dayLabel } from '@/lib/format';

const NOW = new Date(2026, 8, 5); // Sat 5 Sep 2026

describe('dates the way people say them', () => {
  it('writes a weekday, a day and a month with no comma', () => {
    expect(fmtDay('2026-09-05', NOW)).toBe('Sat 5 Sep');
    expect(fmtDay('2026-12-25', NOW)).toBe('Fri 25 Dec');
  });

  it('adds the year only when it is not this year', () => {
    expect(fmtDay('2027-01-02', NOW)).toBe('Sat 2 Jan 2027');
  });

  it('says today, tomorrow and yesterday', () => {
    expect(humanDay('2026-09-05', NOW)).toBe('Today');
    expect(humanDay('2026-09-06', NOW)).toBe('Tomorrow');
    expect(humanDay('2026-09-04', NOW)).toBe('Yesterday');
    expect(humanDay('2026-09-09', NOW)).toBe('Wed 9 Sep');
  });

  it('folds a trip range into the shortest clear form', () => {
    const d = (...x: string[]) => x.map((date) => ({ date }));
    expect(tripRange(d('2026-09-05', '2026-09-06', '2026-09-07'), NOW)).toBe('5 to 7 Sep, 3 days');
    expect(tripRange(d('2026-09-28', '2026-10-02'), NOW)).toBe('28 Sep to 2 Oct, 2 days');
    expect(tripRange(d('2026-12-30', '2027-01-02'), NOW)).toBe('30 Dec 2026 to 2 Jan 2027, 2 days');
    expect(tripRange(d('2026-09-05'), NOW)).toBe('5 Sep, 1 day');
    expect(tripRange([{}, {}], NOW)).toBe('2 days');
  });

  it('labels an undated day by its number', () => {
    expect(dayLabel({}, 1)).toBe('Day 2');
  });
});
