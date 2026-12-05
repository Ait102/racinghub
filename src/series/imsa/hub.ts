// IMSA for the site-wide search and "today in motorsport": the current season on Wikipedia
// (and, from October, the next season's races).
import { carNote, circuitEntries, standingEntries, type HubRace, type SeriesHub } from '../../lib/hub';
import { firstStart } from '../../lib/raceSchedule';
import { validArticle } from '../../lib/wikiArticle';
import { lastListedYear } from '../../lib/yearSeasons';
import { imsaWikipedia } from './api/wikipedia';
import { imsaRaceStart, imsaWeekendSchedule } from './data/schedule';
import { imsa } from './data/seasons';
import type { ImsaStanding } from './domain/season';

export async function loadHub(now = new Date()): Promise<SeriesHub> {
  const season = imsa.current(now);
  // The entry list gives each name its cars, so a make finds its teams; without it names still show.
  // From October the next season's calendar is out: its races join "today in motorsport" too.
  const [{ data }, cars, next] = await Promise.all([
    imsaWikipedia.getSeason(season),
    imsaWikipedia.getParticipants(season).then(
      ({ data: crews }) => {
        const map = new Map<string, string[]>();
        const add = (name: string | undefined, car: string) =>
          name && map.set(name, [...(map.get(name) ?? []), car]);
        for (const crew of crews) {
          add(crew.team?.name, crew.car);
          add(`#${crew.number}`, crew.car);
          for (const { driver } of crew.drivers) add(driver.name, crew.car);
        }
        return map;
      },
      () => new Map<string, string[]>(),
    ),
    lastListedYear(now) > now.getFullYear()
      ? imsaWikipedia.getSeason(String(Number(season) + 1)).then(
          (res) => res.data,
          () => null,
        )
      : null,
  ]);
  return {
    series: 'imsa',
    label: 'IMSA',
    season,
    // A name without an article leads to its class standings.
    entries: [
      ...standingEntries(
        data.standings,
        (who, table) =>
          table.kind !== 'manufacturers' && who.article && validArticle(who.article)
            ? `/imsa/${season}/${table.kind === 'drivers' ? 'driver' : 'team'}/${encodeURIComponent(who.article)}`
            : `/imsa/${season}/standings?t=${table.id}`,
        (table, who) =>
          carNote(
            (table as ImsaStanding).cls,
            table.kind === 'manufacturers'
              ? []
              : (cars.get(who.name) ?? cars.get(/^#\d+/.exec(who.name)?.[0] ?? '') ?? []),
          ),
      ),
      ...circuitEntries(
        data.races.map((race) => ({
          circuit: race.circuit?.name,
          to:
            race.circuit?.article && validArticle(race.circuit.article)
              ? `/imsa/${season}/circuit/${encodeURIComponent(race.circuit.article)}`
              : null,
          note: race.name,
        })),
      ),
    ],
    races: [...hubRaces(data, season), ...(next ? hubRaces(next, String(Number(season) + 1)) : [])],
  };
}

type SeasonData = Awaited<ReturnType<typeof imsaWikipedia.getSeason>>['data'];

function hubRaces(data: SeasonData, season: string): HubRace[] {
  return data.races.flatMap((race) =>
    race.start
      ? [
          {
            name: race.name,
            place: race.circuit?.name ?? null,
            start:
              firstStart(imsaWeekendSchedule(season, race.round)?.sessions.map((s) => s.start) ?? []) ??
              imsaRaceStart(season, race.round) ??
              race.start,
            end: race.end ?? race.start,
            to: `/imsa/${season}/race/${race.round}`,
            done: race.winners.length > 0,
          },
        ]
      : [],
  );
}
