// Seasons named by a single calendar year (IMSA, DTM): ids "2026", newest first, plus the
// remembered choice per series. A failed localStorage only means the current season is opened.

/**
 * Last year listed in the season lists: from October the next year is listed too, because the
 * series publish their calendars in autumn. Its pages show only what the source already has.
 */
export function lastListedYear(now: Date = new Date()): number {
  return now.getFullYear() + (now.getMonth() >= 9 ? 1 : 0);
}

export function yearSeasons(first: number, now: Date = new Date()): string[] {
  const last = lastListedYear(now);
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => String(last - i));
}

export function createYearSeasons(series: string, first: number) {
  const key = `racinghub:${series}:lastSeason`;
  const seasons = (now?: Date) => yearSeasons(first, now);
  const isSeasonId = (id: string | undefined, now?: Date): id is string => !!id && seasons(now).includes(id);
  return {
    seasons,
    isSeasonId,
    /** The season of the current year (opened by default; the next year only when chosen). */
    current: (now: Date = new Date()) => String(now.getFullYear()),
    /** Season id from a /<series>/<season>/… path, if valid. */
    fromPath(pathname: string): string | null {
      const id = new RegExp(`^/${series}/([^/]+)`).exec(pathname)?.[1];
      return isSeasonId(id) ? id : null;
    },
    remember(id: string): void {
      try {
        localStorage.setItem(key, id);
      } catch {
        /* optional */
      }
    },
    /** Last season the user looked at, else the current one. */
    defaultSeason(): string {
      try {
        const id = localStorage.getItem(key);
        if (isSeasonId(id ?? undefined)) return id!;
      } catch {
        /* optional */
      }
      return String(new Date().getFullYear());
    },
  };
}
