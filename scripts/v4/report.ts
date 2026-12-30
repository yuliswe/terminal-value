import { companyOf } from '#src/v3/cards';
import { MILESTONES, REWARDS } from '#src/v3/data/milestones';
import { STAGE_NAME } from '#src/v3/data/names';
import { P } from '#src/v3/data/params';
import { TILES } from '#src/v3/data/tiles';
import { finalScores } from '#src/v3/game';
import { scoreOf, stageOf } from '#src/v3/rules';
import type { Player, Stage } from '#src/v3/types';
import { type GameEvent, type GameRecord, linkedCompanies } from './record';

type Of<K extends GameEvent['kind']> = Extract<GameEvent, { kind: K }>;

const LINES = [400, 500, 600, 700, 800];

const sum = (values: number[]): number => values.reduce((acc, value) => acc + value, 0);
const mean = (values: number[]): number => (values.length ? sum(values) / values.length : 0);
const fix = (value: number, digits = 1): string => value.toFixed(digits);
const share = (part: number, whole: number): string =>
  whole ? `${Math.round((100 * part) / whole)}%` : '-';

function eventsOf<K extends GameEvent['kind']>(records: GameRecord[], kind: K): Of<K>[] {
  return records.flatMap(({ events }) =>
    events.filter((event): event is Of<K> => event.kind === kind)
  );
}

/** The winner's seat in a finished game. */
function winnerOf({ state }: GameRecord): number {
  return finalScores(state)[0].playerIndex;
}

/** How often each value comes up, as `value x count`, smallest first. */
function tally(values: number[]): string {
  const counts = new Map<number, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  const pairs = [...counts].sort(([a], [b]) => a - b);
  return pairs.map(([value, count]) => `${value}:${count}`).join(' ') || '-';
}

function scoreLines(records: GameRecord[]): string[] {
  const totals = records.map(record =>
    record.state.players.map((_, index) => scoreOf(record.state, index).total)
  );
  const all = totals.flat();
  const winners = totals.map(scores => Math.max(...scores));
  const cash = records.flatMap(({ state }) => state.players.map(player => player.cash));
  const winnerCash = records.map(record => record.state.players[winnerOf(record)].cash);
  const early = records.filter(({ state }) => state.year < P.YEARS);
  return [
    `score: average ${fix(mean(all))}, winner ${fix(mean(winners))} (${Math.min(...winners)} to ${Math.max(...winners)}), last ${fix(mean(totals.map(scores => Math.min(...scores))))}`,
    `cash at the end: average ${fix(mean(cash))}, winner ${fix(mean(winnerCash))}, highest ${Math.max(...cash)}`,
    `ended by the score line: ${early.length} of ${records.length} games, by year ${tally(early.map(({ state }) => state.year))}`,
  ];
}

function yearLines(records: GameRecord[]): string[] {
  return Array.from({ length: P.YEARS }, (_, at) => {
    const played = records.filter(({ scores }) => scores.length > at);
    const leaders = played.map(({ scores }) => Math.max(...scores[at]));
    const everyone = played.flatMap(({ scores }) => scores[at]);
    const cash = played.flatMap(record => record.cash[at]);
    const passed = LINES.map(line => `${line}:${leaders.filter(total => total >= line).length}`);
    return `  year ${at + 1} (${played.length} games): leader ${fix(mean(leaders), 0)}, average ${fix(mean(everyone), 0)}, cash ${fix(mean(cash), 0)}; leader at or past ${passed.join(' ')}`;
  });
}

/** What each player held at the end and got in a year, over all player-years played. */
function companyLines(records: GameRecord[]): string[] {
  const players = records.flatMap(({ state }) => state.players);
  const playerYears = sum(records.map(({ state }) => state.players.length * state.year));
  const bought = eventsOf(records, 'purchase').filter(({ source }) => source !== 'founder');
  const of = (source: string): string =>
    fix(bought.filter(event => event.source === source).length / playerYears, 2);
  const perYear = Array.from({ length: P.YEARS }, (_, at) => {
    const count = bought.filter(({ year }) => year === at + 1).length;
    return fix(count / Math.max(1, sum(records.filter(({ state }) => state.year > at).map(({ state }) => state.players.length))), 2);
  });
  const exits = eventsOf(records, 'exit').length;
  return [
    `companies held at the end: ${fix(mean(players.map(player => player.holdings.length)))} each`,
    `purchases a player-year: ${fix(bought.length / playerYears, 2)} (hand ${of('hand')}, premium ${of('premium')}, flagship ${of('flagship')}, from a player ${of('player')}, takeover ${of('raid')}, reorganization ${of('reorg')})`,
    `  by year: ${perYear.join(' ')}`,
    `exits a player-game: ${fix(exits / players.length, 2)}; sales to players a game: ${fix(eventsOf(records, 'soldToPlayer').length / records.length, 2)}; driver cards played a player-game: ${fix(eventsOf(records, 'driver').length / players.length)}; passes a player-game: ${fix(eventsOf(records, 'pass').length / players.length)}; reorganizations a game: ${fix(eventsOf(records, 'reorg').length / records.length, 2)}`,
  ];
}

function flagshipLines(records: GameRecord[]): string[] {
  const bought = eventsOf(records, 'purchase').filter(({ source }) => source === 'flagship');
  const raised = eventsOf(records, 'raised').filter(({ section }) => section === 'flagships');
  const premiumRaised = eventsOf(records, 'raised').filter(({ section }) => section === 'companies');
  const owners = records
    .flatMap(({ state }) => state.players)
    .filter(({ holdings }) => holdings.some(({ cardId }) => companyOf(cardId).flagship));
  const names = new Map<string, number>();
  for (const { cardId } of bought)
    names.set(companyOf(cardId).name, (names.get(companyOf(cardId).name) ?? 0) + 1);
  const said = (events: Of<'raised'>[]): string =>
    `${events.length} raised, average raise ${fix(mean(events.map(({ amount }) => amount)))}, matched ${events.filter(({ matched }) => matched).length}, let go ${events.filter(({ matched }) => !matched).length}`;
  return [
    `flagships bought a game: ${fix(bought.length / records.length, 2)}, average price ${fix(mean(bought.map(({ price }) => price)))}, by year ${tally(bought.map(({ year }) => year))}`,
    `  which: ${[...names].map(([name, count]) => `${name} ${count}`).join(', ') || '-'}`,
    `  companies linked at purchase ${fix(mean(bought.map(({ linked }) => linked)), 2)}, at the end ${fix(mean(owners.map(linkedCompanies)), 2)} an owner; owners at the end ${share(owners.length, sum(records.map(({ state }) => state.players.length)))} of players`,
    `  direct purchases of flagships: ${said(raised)}`,
    `  direct purchases at a premium: ${said(premiumRaised)}`,
  ];
}

function milestoneLines(records: GameRecord[]): string[] {
  const met = eventsOf(records, 'milestone');
  const seats = records.flatMap(({ state, events }) =>
    state.players.map((_, player) => events.filter(event => event.player === player))
  );
  const first = seats.flatMap(events => {
    const years = events.filter(({ kind }) => kind === 'milestone').map(({ year }) => year);
    return years.length ? [Math.min(...years)] : [];
  });
  const allBy6 = seats.filter(
    events => events.filter(({ kind, year }) => kind === 'milestone' && year <= 6).length === 3
  );
  const uses = eventsOf(records, 'reward');
  return [
    'milestones (share of the players who had it on the table, average year met):',
    ...MILESTONES.map(({ id, name, reward }) => {
      const could = sum(
        records.map(({ state }) => (state.milestoneRow.includes(id) ? state.players.length : 0))
      );
      const events = met.filter(event => event.id === id);
      const years = events.map(({ year }) => year);
      return `  ${name} [${REWARDS.find(spec => spec.id === reward)?.name}]: ${share(events.length, could)}, year ${fix(mean(years))} (${tally(years)})`;
    }),
    `  first milestone: ${share(first.length, seats.length)} of players, by year ${tally(first)}; all three by year 6: ${share(allBy6.length, seats.length)}`,
    `  rewards used a player-game: ${REWARDS.map(({ id, name }) => `${name} ${fix(uses.filter(use => use.id === id).length / seats.length, 2)}`).join(', ')}`,
  ];
}

function financeLines(records: GameRecord[]): string[] {
  const seats = sum(records.map(({ state }) => state.players.length));
  const each = (kind: 'debt' | 'repay' | 'equity' | 'buyback'): string =>
    fix(eventsOf(records, kind).length / seats, 2);
  const prices = eventsOf(records, 'buyback').map(({ price }) => price);
  const raids = eventsOf(records, 'raid');
  const late = raids.filter(({ year }) => year >= P.YEARS - 1);
  return [
    `finance a player-game: debt issued ${each('debt')}, repaid ${each('repay')}, equity issued ${each('equity')}, bought back ${each('buyback')} at ${fix(mean(prices))} on average, by year ${tally(eventsOf(records, 'buyback').map(({ year }) => year))}`,
    `hostile takeovers: ${raids.length} in all, ${raids.filter(({ accepted }) => accepted).length} accepted; in the last two years ${late.length}, points the owner lost ${fix(mean(late.map(({ lost }) => lost)))} on average`,
  ];
}

function researchLines(records: GameRecord[]): string[] {
  const seats = sum(records.map(({ state }) => state.players.length));
  const taken = eventsOf(records, 'research');
  const from = (source: string): number => taken.filter(event => event.from === source).length;
  const bids = (section: string): string => {
    const amounts = eventsOf(records, 'bid')
      .filter(event => event.section === section)
      .map(({ amount }) => amount);
    const ended = eventsOf(records, 'bidEnd').filter(event => event.section === section);
    return `bid on ${share(ended.length, from(section))} of the time, average bid ${fix(mean(amounts))}, let go ${share(ended.filter(({ matched }) => !matched).length, ended.length)}`;
  };
  return [
    `research a player-game: company section ${fix(from('companies') / seats, 2)}, driver section ${fix(from('drivers') / seats, 2)}, driver deck ${fix(from('deck') / seats, 2)}, reports opened ${fix(from('report') / seats, 2)}`,
    `  company section: ${bids('companies')}`,
    `  driver section: ${bids('drivers')}`,
  ];
}

function multipleLines(records: GameRecord[]): string[] {
  const gaps = records.flatMap(record => record.gaps);
  const count = (test: (gap: number) => boolean): string => share(gaps.filter(test).length, gaps.length);
  return [
    `multiples when a year's actions are done: above baseline ${count(gap => gap > 0)}, on it ${count(gap => gap === 0)}, below ${count(gap => gap < 0)}; average distance ${fix(mean(gaps), 2)} cells, without sign ${fix(mean(gaps.map(Math.abs)), 2)}`,
  ];
}

function stageShares(records: GameRecord[]): string {
  const points = new Map<string, number>();
  for (const record of records) {
    const seat = winnerOf(record);
    const player = record.state.players[seat];
    for (const { cardId, value } of scoreOf(record.state, seat).companies) {
      const holding = player.holdings.find(held => held.cardId === cardId);
      const card = companyOf(cardId);
      const stage: Stage = holding ? stageOf(holding) : card.stage;
      const grown = stage !== card.stage ? `${STAGE_NAME[card.stage]}→${STAGE_NAME[stage]}` : STAGE_NAME[stage];
      const key = card.flagship ? '龙头' : grown;
      points.set(key, (points.get(key) ?? 0) + value);
    }
  }
  const whole = sum([...points.values()]);
  return [...points]
    .sort(([, a], [, b]) => b - a)
    .map(([key, value]) => `${key} ${share(value, whole)}`)
    .join(', ');
}

function hasFlagship(player: Player): boolean {
  return player.holdings.some(({ cardId }) => companyOf(cardId).flagship);
}

/** The winners' averages beside everybody else's, to see which way of playing wins. */
function comparisonLines(records: GameRecord[]): string[] {
  const rows = records.flatMap(record =>
    record.state.players.map((player, index) => {
      const mine = record.events.filter(event => event.player === index);
      const count = (kind: GameEvent['kind']): number =>
        mine.filter(event => event.kind === kind).length;
      return {
        won: winnerOf(record) === index,
        seat: index,
        sides: player.sides,
        values: {
          purchases: count('purchase') - 1,
          exits: count('exit'),
          drivers: count('driver'),
          milestones: count('milestone'),
          reports: mine.filter(event => event.kind === 'research' && event.from === 'report').length,
          debt: count('debt'),
          passes: count('pass'),
        },
      };
    })
  );
  const winners = rows.filter(({ won }) => won);
  const others = rows.filter(({ won }) => !won);
  const keys = Object.keys(rows[0].values) as (keyof (typeof rows)[0]['values'])[];
  const traders = rows.filter(({ values }) => values.exits >= 2);
  const sides = TILES.flatMap(tile => tile.sides).map(side => {
    const with_ = rows.filter(row => row.sides.includes(side.id));
    return `${side.name} ${with_.filter(({ won }) => won).length}/${with_.length}`;
  });
  return [
    `winners beside the others: ${keys.map(key => `${key} ${fix(mean(winners.map(({ values }) => values[key])))}/${fix(mean(others.map(({ values }) => values[key])))}`).join(', ')}`,
    `  players with two exits or more won ${traders.filter(({ won }) => won).length} of ${traders.length}`,
    `  wins by seat: ${tally(winners.map(({ seat }) => seat + 1))}`,
    `  wins by philosophy: ${sides.join(', ')}`,
  ];
}

function winnerLines(records: GameRecord[]): string[] {
  const winners = records.map(record => record.state.players[winnerOf(record)]);
  return [
    `winner's company points by stage: ${stageShares(records)}`,
    `winner held a flagship in ${winners.filter(hasFlagship).length} of ${records.length} games`,
    ...comparisonLines(records),
  ];
}

/** Everything the simulation prints about a set of games. */
export function reportLines(records: GameRecord[]): string[] {
  return [
    ...scoreLines(records),
    'year ends, after the next macro card is turned:',
    ...yearLines(records),
    ...companyLines(records),
    ...flagshipLines(records),
    ...milestoneLines(records),
    ...financeLines(records),
    ...researchLines(records),
    ...multipleLines(records),
    ...winnerLines(records),
  ];
}
