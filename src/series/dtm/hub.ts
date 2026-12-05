// DTM for the site-wide search and "today in motorsport": the current season on Wikipedia
// (and, from October, the next season's races).
import { carNote, circuitEntries, standingEntries, type HubRace, type SeriesHub } from '../../lib/hub';
import { firstStart } from '../../lib/raceSchedule';
import { validArticle } from '../../lib/wikiArticle';
import { lastListedYear } from '../../lib/yearSeasons';
import { dtmWikipedia } from './api/wikipedia';
import { dtmRaceStart, dtmWeekendSchedule } from './data/schedule';
import { dtm } from './data/seasons';

export async function loadHub(now = new Date()): Promise<SeriesHub> {
  const season = dtm.current(now);
  // The entry list gives each name its cars, so a make finds its teams; without it names still show.
  // From October the next season's calendar is out: its races join "today in motorsport" too.
  const [{ data }, cars, next] = await Promise.all([
    dtmWikipedia.getSeason(season),
    dtmWikipedia.getParticipants(season).then(
      ({ data: crews }) => {
        const map = new Map<string, string[]>();
        const add = (name: string | undefined, car: string) =>
          name && map.set(name, [...(map.get(name) ?? []), car]);
        for (const crew of crews) {
          add(crew.team?.name, crew.car);
          for (const { driver } of crew.drivers) add(driver.name, crew.car);
        }
        return map;
      },
      () => new Map<string, string[]>(),
    ),
    lastListedYear(now) > now.getFullYear()
      ? dtmWikipedia.getSeason(String(Number(season) + 1)).then(
          (res) => res.data,
          () => null,
        )
      : null,
  ]);
  return {
    series: 'dtm',
    label: 'DTM',
    season,
    // A name without an article leads to its standings.
    entries: [
      ...standingEntries(
        data.standings,
        (who, table) =>
          table.kind !== 'manufacturers' && who.article && validArticle(who.article)
            ? `/dtm/${season}/${table.kind === 'drivers' ? 'driver' : 'team'}/${encodeURIComponent(who.article)}`
            : `/dtm/${season}/standings?t=${table.id}`,
        (table, who) => carNote(undefined, table.kind === 'manufacturers' ? [] : (cars.get(who.name) ?? [])),
      ),
      ...circuitEntries(
        data.races.map((race) => ({
          circuit: race.circuit?.name,
          to:
            race.circuit?.article && validArticle(race.circuit.article)
              ? `/dtm/${season}/circuit/${encodeURIComponent(race.circuit.article)}`
              : null,
          note: `Этап ${race.round}`,
        })),
      ),
    ],
    races: [...hubRaces(data, season), ...(next ? hubRaces(next, String(Number(season) + 1)) : [])],
  };
}

type SeasonData = Awaited<ReturnType<typeof dtmWikipedia.getSeason>>['data'];

function hubRaces(data: SeasonData, season: string): HubRace[] {
  return data.races.flatMap((race) =>
    race.date
      ? [
          {
            name: `Этап ${race.round}${race.race ? ` · гонка ${race.race}` : ''}`,
            place: race.circuit?.name ?? null,
            // The event from its first session to this race.
            start:
              firstStart(dtmWeekendSchedule(season, race.round)?.sessions.map((s) => s.start) ?? []) ??
              dtmRaceStart(season, race) ??
              race.date,
            end: dtmRaceStart(season, race) ?? race.date,
            to: `/dtm/${season}/race/${race.index}`,
            done: !!race.winner || !!race.note,
          },
        ]
      : [],
  );
}
