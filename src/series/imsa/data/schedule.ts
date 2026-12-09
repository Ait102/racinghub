import { weekendSpan, type WeekendScheduleData } from '../../../lib/raceSchedule';
import type { ImsaRace } from '../domain/season';
import { scheduleByRound } from './schedule.generated';

/**
 * Sessions of a round as IMSA's official results record them (scripts/fetch-schedules.mjs imsa):
 * known once they have run; null when the source has none yet.
 */
export function imsaWeekendSchedule(season: string, round: number): WeekendScheduleData | null {
  return scheduleByRound[season]?.[String(round)] ?? null;
}

/** Start of the race (date-time with offset), when known. */
export const imsaRaceStart = (season: string, round: number): string | null =>
  imsaWeekendSchedule(season, round)?.sessions.find((s) => s.kind === 'race')?.start ?? null;

/** The weekend from the first session to the race; a race over two days (Daytona) ends on its last day. */
export function imsaRaceDays(season: string, race: Pick<ImsaRace, 'round' | 'start' | 'end'>) {
  const sessions = imsaWeekendSchedule(season, race.round)?.sessions ?? [];
  const multiDay = !!race.end && !!race.start && race.end > race.start;
  return weekendSpan(
    [...sessions.map((s) => s.start), race.start],
    multiDay ? race.end : (imsaRaceStart(season, race.round) ?? race.start),
  );
}
