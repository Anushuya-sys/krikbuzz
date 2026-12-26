import { computeScore, isLegal } from './scoreboard.js';

const top = (map, compare) => [...map.values()]
  .sort((a, b) => compare(a, b) || a.name.localeCompare(b.name)).slice(0, 5);

const entry = (map, name, initial) => {
  if (!map.has(name)) map.set(name, { name, ...initial });
  return map.get(name);
};

const inningsSnapshot = (balls, battingTeam, innings) => {
  const batters = new Map();
  const bowlers = new Map();
  const fallOfWickets = [];
  let total = 0;
  let legal = 0;
  for (const ball of balls) {
    total += ball.runs_batter + ball.extras;
    if (isLegal(ball)) legal += 1;
    const batter = entry(batters, ball.batter, { runs: 0, balls: 0, fours: 0, sixes: 0 });
    batter.runs += ball.runs_batter;
    if (ball.extra_type !== 'wide') batter.balls += 1;
    if (ball.runs_batter === 4) batter.fours += 1;
    if (ball.runs_batter === 6) batter.sixes += 1;

    const bowler = entry(bowlers, ball.bowler, { legalBalls: 0, runsConceded: 0, wickets: 0 });
    if (isLegal(ball)) bowler.legalBalls += 1;
    bowler.runsConceded += ball.runs_batter + (['bye', 'legbye'].includes(ball.extra_type) ? 0 : ball.extras);
    if (ball.is_wicket) {
      if (ball.wicket_type !== 'run out') bowler.wickets += 1;
      fallOfWickets.push({
        wicket: fallOfWickets.length + 1,
        teamRuns: total,
        atOvers: `${Math.floor(legal / 6)}.${legal % 6}`,
        player: ball.player_out,
        type: ball.wicket_type,
      });
    }
  }
  return {
    innings,
    battingTeam,
    ...computeScore(balls),
    topScorers: top(batters, (a, b) => b.runs - a.runs || a.balls - b.balls),
    topBowlers: top(bowlers, (a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded)
      .map((b) => ({ ...b, overs: `${Math.floor(b.legalBalls / 6)}.${b.legalBalls % 6}` })),
    fallOfWickets,
  };
};

export const buildSnapshot = (match, balls) => {
  const innings = [1, 2]
    .map((n) => inningsSnapshot(balls.filter((b) => b.innings === n), n === 1 ? match.team_a : match.team_b, n))
    .filter((i) => i.innings === 1 || match.current_innings === 2);
  const chase = innings[1];
  const target = chase ? innings[0].runs + 1 : null;
  return {
    teams: [match.team_a, match.team_b],
    status: match.status,
    maxOvers: match.max_overs,
    currentInnings: match.current_innings,
    target,
    runsNeeded: chase ? Math.max(target - chase.runs, 0) : null,
    ballsRemaining: match.max_overs * 6 - innings.at(-1).legalBalls,
    innings,
    last12Balls: balls.slice(-12).map((b) => ({
      innings: b.innings, over: b.over_no, batter: b.batter, bowler: b.bowler,
      runs: b.runs_batter + b.extras, extraType: b.extra_type, isWicket: b.is_wicket,
    })),
  };
};
