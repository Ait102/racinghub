import type { Constructor, Driver } from '../domain/types';
import { parseWikiQualifying, parseWikiResults } from './wikiResults';

// Trimmed from "2026 Qatar Grand Prix": flag link before the driver, footer rows spanning the table.
const race = `<table class="wikitable">
<tr><th>Pos.</th><th>No.</th><th>Driver</th><th>Constructor</th><th>Laps</th><th>Time/Retired</th><th>Grid</th><th>Points</th></tr>
<tr><th>1</th><td>12</td><td><span class="flagicon"><a href="/wiki/Italy" title="Italy"><img alt="Italy"></a></span> <a href="/wiki/Kimi_Antonelli" title="Kimi Antonelli">Kimi Antonelli</a></td><td><a href="/wiki/Mercedes-Benz_in_Formula_One" title="Mercedes-Benz in Formula One">Mercedes</a></td><td>57</td><td>1:23:58.209</td><td>2</td><td>25</td></tr>
<tr><th>11</th><td>87</td><td><a href="/wiki/Oliver_Bearman" title="Oliver Bearman">Oliver Bearman</a></td><td><a href="/wiki/Haas_F1_Team" title="Haas F1 Team">Haas-Ferrari</a></td><td>56</td><td>+1 lap</td><td>11</td><td></td></tr>
<tr><th>Ret</th><td>99</td><td><a href="/wiki/New_Driver" title="New Driver">Jan van Neu</a></td><td><a href="/wiki/Haas_F1_Team" title="Haas F1 Team">Haas-Ferrari</a></td><td>34</td><td>Battery</td><td>19</td><td></td></tr>
<tr><th colspan="8">Fastest lap: Kimi Antonelli</th></tr>
<tr><th colspan="8">Source:</th></tr>
</table>`;

const quali = `<table class="wikitable">
<tr><th rowspan="2">Pos.</th><th rowspan="2">No.</th><th rowspan="2">Driver</th><th rowspan="2">Constructor</th><th colspan="3">Qualifying times</th><th rowspan="2">Final grid</th></tr>
<tr><th>Q1</th><th>Q2</th><th>Q3</th></tr>
<tr><th>1</th><td>12</td><td><a href="/wiki/Kimi_Antonelli" title="Kimi Antonelli">Kimi Antonelli</a></td><td><a href="/wiki/Mercedes-Benz_in_Formula_One" title="Mercedes-Benz in Formula One">Mercedes</a></td><td>1:22.708</td><td>1:22.373</td><td>1:21.823</td><td>1</td></tr>
<tr><th>17</th><td>87</td><td><a href="/wiki/Oliver_Bearman" title="Oliver Bearman">Oliver Bearman</a></td><td><a href="/wiki/Haas_F1_Team" title="Haas F1 Team">Haas-Ferrari</a></td><td>1:24.370</td><td></td><td></td><td>17</td></tr>
<tr><th colspan="8">107% time: 1:28.336</th></tr>
</table>`;

const driver = (id: string, article: string, number: string): Driver => ({
  id,
  givenName: '',
  familyName: id,
  code: null,
  number,
  nationality: null,
  url: `http://en.wikipedia.org/wiki/${article}`,
});
const team = (id: string, article: string): Constructor => ({
  id,
  name: id,
  nationality: null,
  url: `http://en.wikipedia.org/wiki/${article}`,
});
const people = {
  drivers: [driver('antonelli', 'Kimi_Antonelli', '12'), driver('bearman', 'Oliver_Bearman', '87')],
  constructors: [team('mercedes', 'Mercedes-Benz_in_Formula_One'), team('haas', 'Haas_F1_Team')],
};

describe('parseWikiResults', () => {
  it('reads the classification as Jolpica writes it, matching names to the season', () => {
    const rows = parseWikiResults(race, people);
    expect(
      rows.map((r) => [
        r.positionText,
        r.driver.id,
        r.constructor?.id,
        r.laps,
        r.time,
        r.status,
        r.grid,
        r.points,
      ]),
    ).toEqual([
      ['1', 'antonelli', 'mercedes', 57, '1:23:58.209', 'Finished', 2, 25],
      ['11', 'bearman', 'haas', 56, null, '+1 lap', 11, 0],
      // A driver the season does not know yet: shown by name, no profile id.
      ['DNF', '', 'haas', 34, null, 'Battery', 19, 0],
    ]);
    expect(rows[2].driver).toMatchObject({ givenName: 'Jan van', familyName: 'Neu', number: '99' });
    expect(rows[2].position).toBeNull();
  });

  it('gives nothing before the article has a classification', () => {
    expect(parseWikiResults('<p>The race will be held on 6 December.</p>', people)).toEqual([]);
  });
});

describe('parseWikiQualifying', () => {
  it('reads Q1–Q3 under a two-row header, leaving missing times empty', () => {
    expect(
      parseWikiQualifying(quali, people).map((r) => [r.position, r.driver.id, r.q1, r.q2, r.q3]),
    ).toEqual([
      [1, 'antonelli', '1:22.708', '1:22.373', '1:21.823'],
      [17, 'bearman', '1:24.370', null, null],
    ]);
  });
});
