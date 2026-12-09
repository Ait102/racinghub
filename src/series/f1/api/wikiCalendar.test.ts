import type { Circuit, RaceEvent } from '../domain/types';
import { parseWikiCalendar } from './wikiCalendar';

// Shape of the "Calendar" section of the 2027 season article: the sprint weekends in prose, then the
// table with the flag link first in the circuit cell.
const html = `<p>The <a href="/wiki/Japanese_Grand_Prix" title="Japanese Grand Prix">Japanese</a> and
<a href="/wiki/Qatar_Grand_Prix" title="Qatar Grand Prix">Qatar</a> Grands Prix will feature the sprint format.</p>
<table class="wikitable">
<tr><th>Round</th><th>Grand Prix</th><th>Circuit</th><th>Race date</th></tr>
<tr><td>1</td><td><a href="/wiki/Bahrain_Grand_Prix" title="Bahrain Grand Prix">Bahrain Grand Prix</a></td>
<td><span class="flagicon"><a href="/wiki/Bahrain" title="Bahrain"><img alt="Bahrain" src="//upload.wikimedia.org/x.svg"></a></span> <a href="/wiki/Bahrain_International_Circuit" title="Bahrain International Circuit">Bahrain International Circuit</a>, Sakhir</td><td>14 March</td></tr>
<tr><td>4</td><td><a href="/wiki/Japanese_Grand_Prix" title="Japanese Grand Prix">Japanese Grand Prix</a></td>
<td><a href="/wiki/Suzuka_Circuit" title="Suzuka Circuit">Suzuka Circuit</a>, Suzuka</td><td>11 April</td></tr>
<tr><td>9</td><td><a href="/wiki/Portuguese_Grand_Prix" title="Portuguese Grand Prix">Portuguese Grand Prix</a></td>
<td><a href="/wiki/New_Circuit" title="New Circuit">New Circuit</a>, Portimão</td><td>20 June<sup>[a]</sup></td></tr>
<tr><td colspan="4">Source:</td></tr>
</table>`;

const circuit = (id: string, name: string, article: string): Circuit => ({
  id,
  name,
  locality: null,
  country: null,
  lat: null,
  long: null,
  url: `https://en.wikipedia.org/wiki/${article}`,
});

describe('parseWikiCalendar', () => {
  it('reads round, Grand Prix, circuit and race day; links circuits Jolpica knows', () => {
    const circuits = [
      circuit('bahrain', 'Bahrain International Circuit', 'Bahrain_International_Circuit'),
      circuit('suzuka', 'Suzuka Circuit', 'Suzuka_International_Racing_Course'),
    ];
    const previous = [{ name: 'Japanese Grand Prix', circuitId: 'suzuka' } as RaceEvent];
    const races = parseWikiCalendar(html, 2027, circuits, previous);
    expect(races.map((r) => [r.round, r.name, r.circuitId, r.circuitName, r.date])).toEqual([
      [1, 'Bahrain Grand Prix', 'bahrain', 'Bahrain International Circuit', '2027-03-14'],
      // Jolpica links an older article title: matched by the same Grand Prix the season before.
      [4, 'Japanese Grand Prix', 'suzuka', 'Suzuka Circuit', '2027-04-11'],
      // Unknown circuit: no Jolpica id, names as the table gives them.
      [9, 'Portuguese Grand Prix', null, 'New Circuit', '2027-06-20'],
    ]);
    expect(races[2].locality).toBe('Portimão');
    expect(races[0]).toMatchObject({ time: null, url: null, hasSprint: false });
    // Sprint weekends come from the prose above the table.
    expect(races.map((r) => r.hasSprint)).toEqual([false, true, false]);
    expect(races[0].sessions).toEqual([{ kind: 'Race', label: 'Гонка', date: '2027-03-14', time: null }]);
  });

  it('gives no races when the article has no calendar table', () => {
    expect(parseWikiCalendar('<p>TBA</p>', 2027, [], [])).toEqual([]);
  });
});
