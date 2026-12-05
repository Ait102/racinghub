export interface WeekendSession {
  label: string;
  start: string | null;
  kind?: 'race' | 'sprint';
  cancelled?: boolean;
}

export interface WeekendScheduleData {
  sessions: WeekendSession[];
  source: string;
  update?: string;
  note?: string;
}

/** Keep each source's local date and offset together, including sessions crossing midnight UTC. */
export function scheduleDay(
  date: string,
  offset: string,
  sessions: [label: string, time: string, kind?: WeekendSession['kind']][],
): WeekendSession[] {
  return sessions.map(([label, time, kind]) => ({ label, start: `${date}T${time}:00${offset}`, kind }));
}

/** Day (YYYY-MM-DD) of a date, or of a date-time in the visitor's zone, as the times on the page are. */
export function localDay(value: string): string {
  if (value.length <= 10) return value.slice(0, 10);
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value.slice(0, 10);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * First and last day of a race weekend: from the first session the source lists to the race.
 * Date-times count in the visitor's zone (like the start times shown next to them); with no
 * sessions it is the race day alone.
 */
export function weekendSpan(
  starts: Array<string | null | undefined>,
  race: string | null | undefined,
): { first: string; last: string } | null {
  const days = starts.flatMap((s) => (s && /^\d{4}-\d{2}-\d{2}/.test(s) ? [localDay(s)] : [])).sort();
  const last = race && /^\d{4}-\d{2}-\d{2}/.test(race) ? localDay(race) : days.at(-1);
  if (!last) return null;
  const first = days[0] && days[0] < last ? days[0] : last;
  return { first, last };
}

/** Earliest of the session starts (date or date-time with zone), or null. */
export function firstStart(starts: Array<string | null | undefined>): string | null {
  return (
    starts
      .filter((s): s is string => !!s && !Number.isNaN(Date.parse(s)))
      .sort((a, b) => Date.parse(a) - Date.parse(b))[0] ?? null
  );
}
