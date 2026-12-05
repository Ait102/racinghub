// F1 for the site-wide search and "today in motorsport": the current season from Jolpica.
import { circuitEntries, type HubRace, type SeriesHub } from '../../lib/hub';
import { firstStart } from '../../lib/raceSchedule';
import { lastListedYear } from '../../lib/yearSeasons';
import { jolpica } from './api/jolpica';
import { driverName } from './domain/mappers';
import type { RaceEvent } from './domain/types';

export async function loadHub(now = new Date()): Promise<SeriesHub> {
  const year = now.getFullYear();
  const [races, drivers, teams, next] = await Promise.all([
    jolpica.getRaces(year),
    jolpica.getDriverStandings(year).catch(() => null),
    jolpica.getConstructorStandings(year).catch(() => null),
    // From October the next season's calendar is out: its races join "today in motorsport" too.
    lastListedYear(now) > year ? jolpica.getRaces(year + 1).catch(() => null) : null,
  ]);
  const lastRound = drivers?.data.round ?? null;
  return {
    series: 'f1',
    label: 'F1',
    season: String(year),
    entries: [
      ...(drivers?.data.rows ?? []).map((row) => ({
        name: driverName(row.driver),
        kind: 'driver' as const,
        to: `/${year}/driver/${row.driver.id}`,
        note: row.constructors.map((c) => c.name).join(', ') || undefined,
      })),
      ...(teams?.data.rows ?? []).map((row) => ({
        name: row.constructor.name,
        kind: 'team' as const,
        to: `/${year}/constructor/${row.constructor.id}`,
      })),
      ...circuitEntries(
        races.data.map((race) => ({
          circuit: race.circuitName,
          to: race.circuitId ? `/${year}/circuit/${race.circuitId}` : null,
          note: race.name,
        })),
      ),
    ],
    races: [
      ...hubRaces(races.data, (round) => lastRound !== null && round <= lastRound),
      ...hubRaces(next?.data ?? [], () => false),
    ],
  };
}

function hubRaces(races: RaceEvent[], done: (round: number) => boolean): HubRace[] {
  return races.flatMap((race) =>
    race.date
      ? [
          {
            name: race.name,
            place: race.circuitName,
            // The weekend: from the first session to the race day.
            start:
              firstStart(race.sessions.map((s) => (s.date && s.time ? `${s.date}T${s.time}` : s.date))) ??
              race.date,
            end: race.date && race.time ? `${race.date}T${race.time}` : (race.date ?? undefined),
            to: `/${race.seasonYear}/race/${race.round}`,
            done: done(race.round),
          },
        ]
      : [],
  );
}
