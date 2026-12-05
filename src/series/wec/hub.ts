// WEC for the site-wide search and "today in motorsport": the current season on Wikipedia
// (and, from October, the next season's races).
import { carNote, circuitEntries, standingEntries, type HubRace, type SeriesHub } from '../../lib/hub';
import { firstStart } from '../../lib/raceSchedule';
import { validArticle } from '../../lib/wikiArticle';
import { lastListedYear } from '../../lib/yearSeasons';
import { wikipedia } from './api/wikipedia';
import { wecWeekendSchedule } from './data/schedule';
import { currentWecSeason } from './data/seasons';

export async function loadHub(now = new Date()): Promise<SeriesHub> {
  const season = currentWecSeason(now);
  // Entry lists give each name its cars, so a make finds its teams; without them names still show.
  // From October the next season's calendar is out: its races join "today in motorsport" too.
  const [{ data }, cars, next] = await Promise.all([
    wikipedia.getSeason(season),
    Promise.all([wikipedia.getParticipants(season, true), wikipedia.getParticipants(season, false)]).then(
      ([drivers, teams]) => {
        const map = new Map<string, string[]>();
        for (const p of [...drivers.data, ...teams.data]) {
          const names = p.cars.map((car) => car.name);
          map.set(p.who.name, names);
          if (p.who.article) map.set(p.who.article, names);
        }
        return map;
      },
      () => new Map<string, string[]>(),
    ),
    lastListedYear(now) > now.getFullYear()
      ? wikipedia.getSeason(String(Number(season) + 1)).then(
          (res) => res.data,
          () => null,
        )
      : null,
  ]);
  return {
    series: 'wec',
    label: 'WEC',
    season,
    entries: [
      ...standingEntries(
        data.standings,
        (who, table) =>
          table.kind !== 'manufacturers' && who.article && validArticle(who.article)
            ? `/wec/${season}/${table.kind === 'drivers' ? 'driver' : 'team'}/${encodeURIComponent(who.article)}`
            : `/wec/${season}/standings`,
        (table, who) =>
          carNote(
            table.title,
            table.kind === 'manufacturers' ? [] : (cars.get(who.name) ?? cars.get(who.article ?? '') ?? []),
          ),
      ),
      ...circuitEntries(
        data.rounds.map((round) => {
          const page = round.eventArticle ?? round.circuit?.article;
          return {
            circuit: round.circuit?.name,
            to:
              page && validArticle(page)
                ? `/wec/${season}/circuit/${encodeURIComponent(page)}${round.circuit?.article ? `?circuit=${encodeURIComponent(round.circuit.article)}` : ''}`
                : null,
            note: round.name,
          };
        }),
      ),
    ],
    races: [...hubRaces(data, season), ...(next ? hubRaces(next, String(Number(season) + 1)) : [])],
  };
}

type SeasonData = Awaited<ReturnType<typeof wikipedia.getSeason>>['data'];

function hubRaces(data: SeasonData, season: string): HubRace[] {
  return data.rounds.flatMap((round) =>
    round.start
      ? [
          {
            name: round.name,
            place: round.circuit?.name ?? round.location,
            start: firstStart(wecWeekendSchedule(round.start).sessions.map((s) => s.start)) ?? round.start,
            end: round.end ?? round.start,
            to: `/wec/${season}/race/${round.round}`,
            done: round.winners.length > 0,
          },
        ]
      : [],
  );
}
