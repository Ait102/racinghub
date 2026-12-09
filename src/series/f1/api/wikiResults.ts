// Results of a race weekend Jolpica has not published yet. Jolpica adds a round hours (sometimes a
// day) after the flag; the Wikipedia article of the Grand Prix carries the classification minutes
// after it, with the FIA documents as its source. Shown as provisional until Jolpica has the round.
import type { GetOptions } from '../../../api/client';
import type { Fetched } from '../../../api/types';
import {
  articleMeta,
  findSection,
  query,
  sectionsOf,
  textOf,
  WIKI_PROVIDER,
  wikiClient,
} from '../../../api/wikipedia';
import { columnIndex, parseHtml, wikiTables, type WikiCell, type WikiLink } from '../../../lib/wikitable';
import type { Constructor, Driver, QualifyingResult, RaceResult } from '../domain/types';

export const PROVISIONAL_PROVIDER = `${WIKI_PROVIDER} (предварительно: Jolpica-F1 ещё не опубликовала этап)`;

export type WikiSession = 'race' | 'sprint' | 'qualifying';

const SECTION: Record<WikiSession, RegExp> = {
  race: /^race classification$/i,
  sprint: /^sprint classification$/i,
  qualifying: /^qualifying classification$/i,
};

/** Drivers and teams the season already knows (Jolpica keeps their Wikipedia links). */
export interface KnownPeople {
  drivers: Driver[];
  constructors: Constructor[];
}

const titleKey = (title: string) => {
  try {
    return decodeURIComponent(title).replace(/_/g, ' ').trim().toLowerCase();
  } catch {
    return title.replace(/_/g, ' ').trim().toLowerCase();
  }
};
const articleOf = (url: string | null) => (url?.includes('/wiki/') ? titleKey(url.split('/wiki/')[1]) : null);

const num = (text: string | undefined) => {
  const n = Number.parseFloat((text ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

/** A cell's main link: the first one with text (the flag icon before a name has none). */
const mainLink = (cell: WikiCell | undefined): WikiLink | null =>
  cell?.links.find((l) => l.text.trim()) ?? null;

function matcher(people: KnownPeople) {
  const drivers = new Map(people.drivers.flatMap((d) => (articleOf(d.url) ? [[articleOf(d.url)!, d]] : [])));
  const byNumber = new Map(people.drivers.flatMap((d) => (d.number ? [[d.number, d]] : [])));
  const teams = new Map(
    people.constructors.flatMap((c) => (articleOf(c.url) ? [[articleOf(c.url)!, c]] : [])),
  );
  return {
    driver(cell: WikiCell | undefined, number: string | null): Driver | null {
      const link = mainLink(cell);
      const name = (link?.text || cell?.text || '').trim();
      if (!name) return null;
      const known =
        (link && drivers.get(titleKey(link.title))) || (number ? byNumber.get(number) : undefined);
      if (known) return known;
      // A driver new to the season: shown by name, without a profile link (empty id).
      const parts = name.split(' ');
      return {
        id: '',
        givenName: parts.slice(0, -1).join(' '),
        familyName: parts.at(-1) ?? name,
        code: null,
        number,
        nationality: null,
        url: null,
      };
    },
    team(cell: WikiCell | undefined): Constructor | null {
      const link = mainLink(cell);
      const known = link && teams.get(titleKey(link.title));
      if (known) return known;
      const name = (link?.text || cell?.text || '').trim();
      return name ? { id: '', name, nationality: null, url: null } : null;
    },
  };
}

function classificationTable(html: string) {
  return wikiTables(parseHtml(html)).find(
    (t) => columnIndex(t, /\bpos\b/i) >= 0 && columnIndex(t, /^driver$/i) >= 0,
  );
}

/** Unclassified finishes, spelled as the Jolpica mapper shows them. */
const POS_CODES: Record<string, string> = {
  RET: 'DNF',
  DNF: 'DNF',
  DSQ: 'DSQ',
  DNS: 'DNS',
  NC: 'NC',
  EX: 'EX',
  DNQ: 'DNQ',
};

/** Race or sprint classification, in the shape of Jolpica results. */
export function parseWikiResults(html: string, people: KnownPeople): RaceResult[] {
  const table = classificationTable(html);
  if (!table) return [];
  const col = (re: RegExp) => columnIndex(table, re);
  const c = {
    pos: col(/\bpos\b/i),
    no: col(/^no\.?$/i),
    driver: col(/^driver$/i),
    team: col(/^constructor$/i),
    laps: col(/^laps$/i),
    time: col(/time|retired/i),
    grid: col(/^grid$/i),
    points: col(/^points$/i),
  };
  const who = matcher(people);
  return table.rows.flatMap((row) => {
    const posText = row[c.pos]?.text ?? '';
    const number = row[c.no]?.text || null;
    const driver = who.driver(row[c.driver], number);
    // Footer rows ("Fastest lap", "Source") have no driver cell of their own.
    if (!driver || row[c.driver] === row[c.pos] || !/^(\d+|Ret|DSQ|DNS|DNF|NC|DNQ|EX)$/i.test(posText))
      return [];
    const timeText = row[c.time]?.text ?? '';
    const isTime = /^\+?\d+(:\d+)*\.\d+$/.test(timeText.replace(/\s/g, ''));
    return [
      {
        number,
        position: /^\d+$/.test(posText) ? Number(posText) : null,
        // Jolpica's codes for the other outcomes (R retired, D disqualified, W did not start…).
        positionText: POS_CODES[posText.toUpperCase()] ?? posText,
        driver,
        constructor: who.team(row[c.team]),
        grid: c.grid >= 0 ? num(row[c.grid]?.text) : null,
        laps: c.laps >= 0 ? num(row[c.laps]?.text) : null,
        status: isTime ? 'Finished' : timeText || null,
        time: isTime ? timeText : null,
        // An empty points cell is no points, as Jolpica writes it.
        points: c.points >= 0 ? (num(row[c.points]?.text) ?? 0) : null,
      },
    ];
  });
}

/** Qualifying classification (Q1–Q3 times as published). */
export function parseWikiQualifying(html: string, people: KnownPeople): QualifyingResult[] {
  const table = classificationTable(html);
  if (!table) return [];
  const col = (re: RegExp) => columnIndex(table, re);
  const c = {
    pos: col(/\bpos\b/i),
    no: col(/^no\.?$/i),
    driver: col(/^driver$/i),
    team: col(/^constructor$/i),
    q1: col(/\bq1$/i),
    q2: col(/\bq2$/i),
    q3: col(/\bq3$/i),
  };
  const who = matcher(people);
  const time = (cell: WikiCell | undefined) => (cell && /\d:\d\d\.\d+/.test(cell.text) ? cell.text : null);
  return table.rows.flatMap((row) => {
    const posText = row[c.pos]?.text ?? '';
    const driver = who.driver(row[c.driver], row[c.no]?.text || null);
    if (!driver || !/^\d+$/.test(posText)) return [];
    return [
      {
        position: Number(posText),
        driver,
        constructor: who.team(row[c.team]),
        q1: time(row[c.q1]),
        q2: time(row[c.q2]),
        q3: time(row[c.q3]),
      },
    ];
  });
}

/** The classification section of the Grand Prix article as HTML ('' when it is not there yet). */
export async function getWikiClassification(
  year: number,
  raceName: string,
  session: WikiSession,
  opts: GetOptions = {},
): Promise<Fetched<string>> {
  const title = `${year} ${raceName}`;
  const toc = await wikiClient.get(query({ page: title, prop: 'sections' }), opts);
  const section = findSection(sectionsOf(toc.data), SECTION[session]);
  const res = section
    ? await wikiClient.get(query({ page: title, prop: 'text', section: section.index }), opts)
    : null;
  const meta = articleMeta((res ?? toc).meta, title);
  return { data: res ? textOf(res.data) : '', meta: { ...meta, provider: PROVISIONAL_PROVIDER } };
}
