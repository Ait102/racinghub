// Formula E for the site-wide search and "today in motorsport". The newest season gives the races;
// before its first race it has no standings yet, so names come from the season before.
import { circuitEntries, standingEntries, type SeriesHub } from '../../lib/hub';
import { firstStart } from '../../lib/raceSchedule';
import { validArticle } from '../../lib/wikiArticle';
import { wikipedia } from './api/wikipedia';
import { feWeekendSchedule } from './data/schedule';
import { feSeasons, seasonLabel } from './data/seasons';

export async function loadHub(now = new Date()): Promise<SeriesHub> {
  const [newest, previous] = feSeasons(now);
  const current = (await wikipedia.getSeason(newest)).data;
  const named = current.standings.length || !previous ? current : (await wikipedia.getSeason(previous)).data;
  return {
    series: 'fe',
    label: 'Formula E',
    season: seasonLabel(newest),
    entries: [
      ...standingEntries(
        named.standings,
        (who, table) =>
          table.kind !== 'manufacturers' && who.article && validArticle(who.article)
            ? `/fe/${named.id}/${table.kind === 'drivers' ? 'driver' : 'team'}/${encodeURIComponent(who.article)}`
            : `/fe/${named.id}/${table.kind === 'drivers' ? 'drivers' : 'teams'}`,
        () => `сезон ${seasonLabel(named.id)}`,
      ),
      ...circuitEntries(
        current.rounds.map((round) => ({
          circuit: round.circuit?.name,
          to: `/fe/${newest}/race/${round.round}`,
          note: round.name,
        })),
      ),
    ],
    races: current.rounds.flatMap((round) =>
      round.start
        ? [
            {
              name: round.name,
              place: round.circuit?.name ?? round.country?.country ?? null,
              start: firstStart(feWeekendSchedule(newest, round).sessions.map((s) => s.start)) ?? round.start,
              end:
                feWeekendSchedule(newest, round).sessions.find((s) => s.kind === 'race')?.start ??
                round.end ??
                round.start,
              to: `/fe/${newest}/race/${round.round}`,
              done: !!round.winner,
            },
          ]
        : [],
    ),
  };
}
