import assert from 'node:assert/strict';
import {test} from 'node:test';
import {battleStats, buildBattles, hiddenStats, hitschRemark, instinctPoints, scoreOf, radarPoint, statMaxima, initials, opponentOf, pickMatches, statLeader, statsShare, verdict} from '../src/lib/fanDuel.ts';

const HCD = 'HC Davos';
const USC = 'U.S. Collegiate Selects';
let id = 0;
const player = (team, name, stats) => ({
  player_id: `p${++id}`, full_name: name, jersey_number: id, team_name: team,
  goals: 0, assists: 0, points: 0, shots_on_goal: 0, shot_attempts: 0, xg_total: 0, ...stats,
});
const players = [
  player(HCD, 'Calle Andersson', {assists: 3, points: 3, shots_on_goal: 2, shot_attempts: 4, xg_total: 0.3}),
  player(HCD, 'Enzo Corvi', {goals: 2, points: 2, shots_on_goal: 4, shot_attempts: 6, xg_total: 0.9}),
  player(HCD, 'Filip Zadina', {goals: 1, assists: 1, points: 2, shots_on_goal: 5, shot_attempts: 9, xg_total: 1.1}),
  player(HCD, 'Simon Ryfors', {assists: 1, points: 1, shots_on_goal: 3, shot_attempts: 3, xg_total: 0.4}),
  player(HCD, 'Chris Egli', {assists: 1, points: 1, shots_on_goal: 1, shot_attempts: 2, xg_total: 0.1}),
  player(HCD, 'Yannick Frehner', {shot_attempts: 1}),
  player(USC, 'Gavin McCarthy', {assists: 2, points: 2, shots_on_goal: 1, shot_attempts: 2, xg_total: 0.2}),
  player(USC, 'Ryan Leonard', {goals: 2, points: 2, shots_on_goal: 3, shot_attempts: 5, xg_total: 0.8}),
  player(USC, 'Cole Hutson', {goals: 1, points: 1, shots_on_goal: 4, shot_attempts: 8, xg_total: 0.7}),
  player(USC, 'Will Smith', {assists: 1, points: 1, shots_on_goal: 2, shot_attempts: 3, xg_total: 0.3}),
  player(USC, 'Macklin Celebrini', {shots_on_goal: 2, shot_attempts: 4, xg_total: 0.2}),
  player(USC, 'Gabe Perreault', {shot_attempts: 1}),
];

for (const level of ['beginner', 'expert']) {
  test(`${level}: three battles, one player from each team, nobody twice`, () => {
    const battles = buildBattles(players, HCD, USC, level);
    assert.equal(battles.length, 3);
    const ids = battles.flatMap((battle) => [battle.left.player_id, battle.right.player_id]);
    assert.equal(new Set(ids).size, ids.length);
    for (const battle of battles) {
      assert.equal(battle.left.team_name, HCD);
      assert.equal(battle.right.team_name, USC);
    }
    assert.equal(battles.some((battle) => battle.stat === 'xg_total'), level === 'expert');
  });
}

test('the playmaker battle pairs the assist leaders', () => {
  const [first] = buildBattles(players, HCD, USC, 'beginner');
  assert.equal(first.title, 'Top Playmaker');
  assert.equal(first.left.full_name, 'Calle Andersson');
  assert.equal(first.right.full_name, 'Gavin McCarthy');
  assert.deepEqual(verdict(first), {winner: 'left', left: 3, right: 2});
  assert.equal(pickMatches(first, 'left'), true);
  assert.equal(pickMatches(first, 'right'), false);
});

test('the fan team is always on the left', () => {
  const battles = buildBattles(players, USC, HCD, 'expert');
  assert.ok(battles.every((battle) => battle.left.team_name === USC));
});

test('equal scores are never paired', () => {
  assert.deepEqual(buildBattles([player(HCD, 'A One', {assists: 1}), player(USC, 'B Two', {assists: 1})], HCD, USC, 'beginner'), []);
  // With a third player the battle pairs the two who differ.
  const [battle] = buildBattles([player(HCD, 'A One', {assists: 1}), player(USC, 'B Two', {assists: 1}), player(USC, 'C Three', {assists: 2})], HCD, USC, 'beginner');
  assert.equal(battle.right.full_name, 'C Three');
});

test('the closest pair among the leaders plays, not simply the two leaders', () => {
  const field = [
    player(HCD, 'Top Scorer', {goals: 4}), player(HCD, 'Second Scorer', {goals: 2}),
    player(USC, 'Lone Scorer', {goals: 2}), player(USC, 'Small Scorer', {goals: 1}),
  ];
  const finisher = buildBattles(field, HCD, USC, 'beginner').find((battle) => battle.id === 'finisher');
  // 4 against 2 is a gap of 50%, 2 against 1 too; 4 against 1 is wider. The stronger pair wins: 4 + 2.
  assert.deepEqual([finisher.left.full_name, finisher.right.full_name], ['Top Scorer', 'Lone Scorer']);
  const close = [...field, player(HCD, 'Near Scorer', {goals: 3})];
  const closer = buildBattles(close, HCD, USC, 'beginner').find((battle) => battle.id === 'finisher');
  // 3 against 2 (33%) is closer than 4 against 2 (50%).
  assert.equal(closer.left.full_name, 'Near Scorer');
});

test('battles where nobody has the stat are left out, and missing teams give none', () => {
  const quiet = [player(HCD, 'A One', {shot_attempts: 1}), player(USC, 'B Two', {shot_attempts: 2})];
  assert.deepEqual(buildBattles(quiet, HCD, USC, 'beginner').map((battle) => battle.id), ['volume']);
  assert.deepEqual(buildBattles(quiet, HCD, 'Nobody', 'beginner'), []);
});

test('opponent and initials', () => {
  assert.equal(opponentOf(HCD, players), USC);
  assert.equal(opponentOf('Neutral', players), HCD);
  assert.equal(opponentOf(HCD, players.filter((p) => p.team_name === HCD)), null);
  assert.equal(initials('Calle Andersson'), 'CA');
  assert.equal(initials('Zadina'), 'Z');
});

test('stat leaders and the share of stats a pick leads', () => {
  const [first] = buildBattles(players, HCD, USC, 'beginner');
  // Calle Andersson against Gavin McCarthy: A 3-2, PTS 3-2, SOG 2-1, SHOTS 4-2, G 0-0.
  assert.equal(statLeader(first, 'goals'), null);
  assert.equal(statLeader(first, 'assists'), 'left');
  const stats = battleStats(first, 'beginner');
  assert.equal(stats[0].key, 'assists');
  assert.ok(!stats.some((stat) => stat.key === 'xg_total'));
  assert.equal(statsShare(first, 'left', stats), 100);
  assert.equal(statsShare(first, 'right', stats), 0);
  assert.ok(battleStats(first, 'expert').some((stat) => stat.key === 'xg_total'));
});

test('radar geometry and axis maxima', () => {
  const close = ([x, y], [ex, ey]) => assert.ok(Math.abs(x - ex) < 1e-9 && Math.abs(y - ey) < 1e-9, `${x},${y}`);
  close(radarPoint(0, 5, 1, 300, 100), [150, 50]);
  close(radarPoint(0, 5, 0, 300, 100), [150, 150]);
  close(radarPoint(1, 4, 0.5, 300, 100), [200, 150]);
  close(radarPoint(0, 5, 3, 300, 100), [150, 50]);
  const maxima = statMaxima(players);
  assert.equal(maxima.assists, 3);
  assert.equal(maxima.shot_attempts, 9);
  assert.equal(maxima.xg_total, 1.1);
});

test('the deciding stats stay hidden until the result', () => {
  const [first] = buildBattles(players, HCD, USC, 'beginner');
  const before = battleStats(first, 'beginner', false).map((stat) => stat.key);
  assert.deepEqual(before, ['goals', 'shots_on_goal', 'shot_attempts']);
  assert.deepEqual(hiddenStats(first, 'beginner').map((stat) => stat.key), ['assists', 'points']);
  assert.ok(battleStats(first, 'beginner').some((stat) => stat.key === 'assists'));
});

test('broad battles combine stats into one score', () => {
  const danger = buildBattles(players, HCD, USC, 'expert').find((battle) => battle.id === 'danger');
  // Danger score = xG + 0.1 per shot on goal.
  const danger_of = (p) => Math.round((p.xg_total + 0.1 * p.shots_on_goal) * 100) / 100;
  assert.equal(scoreOf(danger.score, danger.left), danger_of(danger.left));
  const result = verdict(danger);
  assert.deepEqual([result.left, result.right], [danger_of(danger.left), danger_of(danger.right)]);
  assert.notEqual(result.winner, 'tie');
});

test('the bet: right earns the stake, wrong costs it minus one', () => {
  assert.deepEqual([1, 2, 3].map((level) => instinctPoints(true, level)), [1, 2, 3]);
  assert.deepEqual([1, 2, 3].map((level) => instinctPoints(false, level)), [-0, -1, -2]);
});

test('Hitsch argues from the visible stats and never names the winner', () => {
  const [first] = buildBattles(players, HCD, USC, 'beginner');
  const stats = battleStats(first, 'beginner', false);
  // Visible: goals 0-0, shots on goal 2-1, shot attempts 4-2 for Andersson.
  assert.match(hitschRemark(first, 'left', stats), /^Andersson is not behind in anything you can see/);
  assert.match(hitschRemark(first, 'right', stats), /^Andersson has more shots on goal: 2 to 1\. Does that matter/);
  const level = {...first, right: {...first.left, full_name: 'Twin Player', player_id: 'x'}};
  assert.equal(hitschRemark(level, 'left', stats), 'Level in everything you can see. This one comes down to the hidden number.');
  for (const side of ['left', 'right']) assert.doesNotMatch(hitschRemark(first, side, stats), /assist/i);
});
