import { Link } from 'react-router-dom';

import { useNow } from '../hooks/useNow';
import { formatWeekend } from '../lib/format';
import { daysTo, upcomingRaces, weekRaces, type HubRace, type SeriesHub } from '../lib/hub';
import { localDay } from '../lib/raceSchedule';
import { HUB_LABELS, useHubs } from './hubs';

function when(race: HubRace, now: Date): string {
  const days = daysTo(race, now);
  if (days < 0) return 'идёт';
  if (days === 0) return 'сегодня';
  if (days === 1) return 'завтра';
  return `через ${days} дн.`;
}

/** The weekend from its first session to the race ("4–6 декабря"); a one-day event with its start time. */
function dateLabel(race: HubRace): string {
  const first = localDay(race.start);
  const last = localDay(race.end ?? race.start);
  if (last > first) return formatWeekend(first, last);
  // One day: the race start when the source gives it (not the first session's).
  const at = race.end ?? race.start;
  const time =
    at.length > 10
      ? `, ${new Date(at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`
      : '';
  return `${formatWeekend(first, first)}${time}`;
}

function RaceList({ races, now }: { races: Array<HubRace & { hub: SeriesHub }>; now: Date }) {
  return (
    <ol className="today__list">
      {races.map((race) => (
        <li key={`${race.hub.series}-${race.to}`}>
          <Link to={race.to} className={`today__race today__race--${race.hub.series}`}>
            <span className="today__series">{race.hub.label}</span>
            <span className="today__name">{race.name}</span>
            <span className="today__place muted small">{race.place ?? ''}</span>
            <span className="today__date small">{dateLabel(race)}</span>
            <span className={`today__when${daysTo(race, now) <= 0 ? ' is-now' : ''}`}>{when(race, now)}</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

/** Start page: the race weekends of this week in every championship; the next ones when there are none. */
export function ThisWeek() {
  const hubs = useHubs();
  const now = useNow(60_000);
  const week = hubs ? weekRaces(hubs.hubs, now) : [];
  const next = hubs && week.length === 0 ? upcomingRaces(hubs.hubs, now, 1) : [];
  return (
    <section className="today" aria-labelledby="today-title">
      <h2 className="section-title" id="today-title">
        На этой неделе
      </h2>
      {!hubs ? (
        <p className="muted" role="status">
          Собираем календари чемпионатов…
        </p>
      ) : week.length > 0 ? (
        <RaceList races={week} now={now} />
      ) : next.length > 0 ? (
        <>
          <p className="muted">На этой неделе гонок нет. Ближайшие этапы:</p>
          <RaceList races={next} now={now} />
        </>
      ) : (
        <p className="muted">У источников нет предстоящих гонок текущих сезонов.</p>
      )}
      {hubs && hubs.failed.length > 0 && (
        <p className="muted small">
          Нет данных: {hubs.failed.map((id) => HUB_LABELS[id]).join(', ')} — источник не ответил.
        </p>
      )}
      <p className="muted small">
        Неделя — с понедельника по воскресенье по вашему времени. Даты — по календарям источников (Jolpica-F1,
        Википедия, официальные расписания); время старта — где источник его публикует.
      </p>
    </section>
  );
}
