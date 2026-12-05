// @vitest-environment node
import { formatWeekend } from './format';
import { firstStart, weekendSpan } from './raceSchedule';

describe('race weekend days', () => {
  it('spans from the first session to the race; the race day alone without sessions', () => {
    expect(weekendSpan(['2026-03-08', '2026-03-06', null], '2026-03-08')).toEqual({
      first: '2026-03-06',
      last: '2026-03-08',
    });
    expect(weekendSpan([], '2027-03-14')).toEqual({ first: '2027-03-14', last: '2027-03-14' });
    // Sessions after this race (DTM race 1 on Saturday, race 2 on Sunday) do not stretch it.
    expect(weekendSpan(['2026-04-24', '2026-04-26'], '2026-04-25')).toEqual({
      first: '2026-04-24',
      last: '2026-04-25',
    });
    expect(weekendSpan([], null)).toBeNull();
  });

  it('writes the days in Russian, across a month when needed', () => {
    expect(formatWeekend('2026-12-04', '2026-12-06')).toBe('4–6 декабря');
    expect(formatWeekend('2026-02-27', '2026-03-01')).toBe('27 февраля – 1 марта');
    expect(formatWeekend('2026-12-06', '2026-12-06')).toBe('6 декабря');
  });

  it('finds the earliest session across time zones', () => {
    expect(firstStart(['2026-01-24T13:40:00-05:00', '2026-01-22T09:00:00-05:00', null, 'x'])).toBe(
      '2026-01-22T09:00:00-05:00',
    );
    expect(firstStart([])).toBeNull();
  });
});
