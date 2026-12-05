import { useState } from 'react';
import { Link } from 'react-router-dom';

import { DataState } from '../../../components/DataState';
import { PageHeader } from '../../../components/PageHeader';
import { ScheduleMoment, WeekendDates } from '../../../components/WeekendSchedule';
import { useNow } from '../../../hooks/useNow';
import { weekendSpan } from '../../../lib/raceSchedule';
import { imsaRaceStart, imsaWeekendSchedule } from '../data/schedule';
import {
  enduranceHours,
  IMSA_STATUS_LABELS,
  imsaRaceStatus,
  nextImsaRace,
  raceCountry,
  type ImsaRace,
  type ImsaStatus,
} from '../domain/season';
import { useImsaSeason } from '../hooks/data';
import {
  ClassTag,
  CountryFlag,
  EnduranceBadge,
  IMSA_EMPTY,
  ImsaGuard,
  ImsaSourceNote,
  ImsaStatusBadge,
} from './common';

const ORDER: ImsaStatus[] = ['completed', 'live', 'upcoming', 'awaiting', 'unknown'];

export function ImsaCalendarPage() {
  return <ImsaGuard>{(season) => <Calendar key={season} season={season} />}</ImsaGuard>;
}

function Calendar({ season }: { season: string }) {
  const res = useImsaSeason(season);
  const now = useNow(60_000);
  const [filter, setFilter] = useState<'all' | ImsaStatus>('all');
  return (
    <section className="page">
      <PageHeader eyebrow={`IMSA ${season}`} title="Календарь">
        <p className="lead">Не все классы едут каждую гонку: состав классов — как в расписании источника.</p>
      </PageHeader>
      <DataState
        state={res}
        isEmpty={(data) => data.races.length === 0}
        emptyText={IMSA_EMPTY(res.status === 'success' ? res.data.unavailable : false)}
      >
        {(data) => {
          const races = data.races.map((race) => ({ race, status: imsaRaceStatus(race, now) }));
          const next = nextImsaRace(data.races, now);
          const statuses = ORDER.filter((s) => races.some((r) => r.status === s));
          const shown = filter === 'all' ? races : races.filter((r) => r.status === filter);
          return (
            <>
              <div className="chips" role="group" aria-label="Фильтр по статусу">
                {(['all', ...statuses] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    className="chip"
                    aria-pressed={filter === s}
                    onClick={() => setFilter(s)}
                  >
                    {s === 'all' ? 'Все' : IMSA_STATUS_LABELS[s]}{' '}
                    <span className="chip__count">
                      {s === 'all' ? races.length : races.filter((r) => r.status === s).length}
                    </span>
                  </button>
                ))}
              </div>
              <ol className="race-grid">
                {shown.map(({ race, status }) => (
                  <li key={race.round}>
                    <Link
                      to={`/imsa/${season}/race/${race.round}`}
                      className={`race-card race-card--${status}${next?.round === race.round ? ' race-card--next' : ''}${enduranceHours(race) ? ' race-card--endurance' : ''}`}
                    >
                      {next?.round === race.round && <span className="race-card__next">Следующая</span>}
                      <span className="race-card__top">
                        <span className="race-card__round">Этап {race.round}</span>
                        <span className="race-card__badges">
                          {enduranceHours(race) && <EnduranceBadge hours={enduranceHours(race)!} />}
                          <ImsaStatusBadge status={status} />
                        </span>
                      </span>
                      <span className="race-card__name">{race.name}</span>
                      <span className="race-card__place">
                        <CountryFlag country={raceCountry(race.location)} />
                        {race.circuit?.name ?? 'Трасса не указана'}
                      </span>
                      <RaceDays season={season} race={race} />
                      <span className="imsa-class-list">
                        {race.winners.length
                          ? race.winners.map((w) => <ClassTag key={w.cls} cls={w.cls} />)
                          : race.classes && <span className="muted small">Классы: {race.classes}</span>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
              <ImsaSourceNote />
            </>
          );
        }}
      </DataState>
    </section>
  );
}

/** The weekend from the first session to the race, then the race start when the results record it. */
function RaceDays({ season, race }: { season: string; race: ImsaRace }) {
  const start = imsaRaceStart(season, race.round);
  const sessions = imsaWeekendSchedule(season, race.round)?.sessions ?? [];
  // A race over two days (Daytona) ends on the source's last day; otherwise on the race start.
  const multiDay = !!race.end && !!race.start && race.end > race.start;
  const days = weekendSpan(
    [...sessions.map((s) => s.start), race.start],
    multiDay ? race.end : (start ?? race.start),
  );
  return (
    <>
      <span className="race-card__date">
        {days ? <WeekendDates {...days} /> : race.dateText || '—'}
        {race.length && ` · ${race.length}`}
      </span>
      {start && (
        <span className="small muted">
          Старт · <ScheduleMoment start={start} />
        </span>
      )}
    </>
  );
}
