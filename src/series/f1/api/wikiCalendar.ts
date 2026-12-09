// F1 calendar of a season Jolpica does not list yet (the next year): the "Calendar" table of the
// English Wikipedia season article. Only what the article gives — round, Grand Prix, circuit, race
// day and the sprint weekends named above the table, no session times. Circuits get their Jolpica id by the Wikipedia article Jolpica links to,
// else by the same Grand Prix the season before; otherwise the circuit has no page here.
import type { GetOptions } from '../../../api/client';
import type { Fetched } from '../../../api/types';
import { articleMeta, findSection, query, sectionsOf, textOf, wikiClient } from '../../../api/wikipedia';
import { columnIndex, parseHtml, wikiTables } from '../../../lib/wikitable';
import type { Circuit, RaceEvent } from '../domain/types';

export const f1SeasonArticle = (year: number) => `${year} Formula One World Championship`;

const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];

const titleKey = (title: string) => {
  try {
    return decodeURIComponent(title).replace(/_/g, ' ').trim().toLowerCase();
  } catch {
    return title.replace(/_/g, ' ').trim().toLowerCase();
  }
};

/** "14 March" (footnote marks ignored) → "2027-03-14"; null when the cell is not a day. */
function isoDay(text: string, year: number): string | null {
  const m = /(\d{1,2})\s+([A-Za-z]+)/.exec(text);
  const month = m ? MONTHS.indexOf(m[2].toLowerCase()) : -1;
  if (!m || month < 0) return null;
  return `${year}-${String(month + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}

export function parseWikiCalendar(
  html: string,
  year: number,
  circuits: Circuit[],
  previous: RaceEvent[],
): RaceEvent[] {
  const byArticle = new Map(
    circuits.flatMap((c) => {
      const title = c.url?.split('/wiki/')[1];
      return title ? [[titleKey(title), c] as const] : [];
    }),
  );
  const byId = new Map(circuits.map((c) => [c.id, c]));
  const doc = parseHtml(html);
  // Sprint weekends are named in the prose above the table: "The Bahrain, … Grands Prix will
  // feature the sprint format." Each name links the Grand Prix article.
  const sprints = new Set(
    [...doc.querySelectorAll('p')]
      .filter((p) => /sprint/i.test(p.textContent ?? ''))
      .flatMap((p) =>
        [...p.querySelectorAll('a[title]')].map((a) => titleKey(a.getAttribute('title') ?? '')),
      ),
  );
  const table = wikiTables(doc).find(
    (t) => columnIndex(t, /^round$/i) >= 0 && columnIndex(t, /grand prix/i) >= 0,
  );
  if (!table) return [];
  const col = {
    round: columnIndex(table, /^round$/i),
    name: columnIndex(table, /grand prix/i),
    circuit: columnIndex(table, /circuit/i),
    date: columnIndex(table, /date/i),
  };
  return table.rows.flatMap((row) => {
    const round = Number(row[col.round]?.text);
    const nameLink = row[col.name]?.links[0];
    const name = nameLink?.text || row[col.name]?.text || '';
    const date = isoDay(row[col.date]?.text ?? '', year);
    if (!Number.isInteger(round) || round < 1 || !name || !date) return [];
    const cell = row[col.circuit];
    // The first link of the cell is the country flag; the circuit is the first link with text.
    const link = cell?.links.find((l) => l.text.trim());
    const known =
      (link && byArticle.get(titleKey(link.title))) ||
      byId.get(previous.find((r) => r.name === name)?.circuitId ?? '') ||
      null;
    const place = cell?.text.split(',').slice(1).join(',').trim() || null;
    return [
      {
        seasonYear: year,
        round,
        name,
        circuitId: known?.id ?? null,
        circuitName: known?.name ?? link?.text ?? cell?.text.split(',')[0].trim() ?? null,
        locality: known?.locality ?? place,
        country: known?.country ?? cell?.flags[0]?.country ?? null,
        url: null,
        date,
        time: null,
        sessions: [{ kind: 'Race' as const, label: 'Гонка', date, time: null }],
        hasSprint: sprints.has(titleKey(nameLink?.title ?? name)),
      },
    ];
  });
}

export async function getWikiCalendar(
  year: number,
  refs: () => Promise<{ circuits: Circuit[]; previous: RaceEvent[] }>,
  opts: GetOptions = {},
): Promise<Fetched<RaceEvent[]>> {
  const title = f1SeasonArticle(year);
  const toc = await wikiClient.get(query({ page: title, prop: 'sections' }), opts);
  const section = findSection(sectionsOf(toc.data), /^calendar$/i, true);
  if (!section) return { data: [], meta: articleMeta(toc.meta, title) };
  const [res, known] = await Promise.all([
    wikiClient.get(query({ page: title, prop: 'text', section: section.index }), opts),
    refs(),
  ]);
  return {
    data: parseWikiCalendar(textOf(res.data), year, known.circuits, known.previous),
    meta: articleMeta(res.meta, title),
  };
}
