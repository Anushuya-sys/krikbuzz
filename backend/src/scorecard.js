import { computeScore, isLegal } from './scoreboard.js';

const oversText = (legal) => `${Math.floor(legal / 6)}.${legal % 6}`;
const rate = (runs, balls, per) => (balls ? Number(((runs * per) / balls).toFixed(2)) : 0);
const conceded = (ball) => ball.runs_batter + (['wide', 'noball'].includes(ball.extra_type) ? ball.extras : 0);

const dismissal = ({ wicket_type: type, fielder, bowler }) => {
  if (type === 'run out') return fielder ? `run out (${fielder})` : 'run out';
  if (type === 'caught') {
    if (fielder === bowler) return `c & b ${bowler}`;
    return fielder ? `c ${fielder} b ${bowler}` : `caught, b ${bowler}`;
  }
  if (type === 'stumped') return fielder ? `st ${fielder} b ${bowler}` : `stumped, b ${bowler}`;
  if (type === 'lbw') return `lbw b ${bowler}`;
  return `b ${bowler}`;
};

export const inningsScorecard = (balls) => {
  const batters = new Map();
  const bowlers = new Map();
  const overs = new Map();
  const extras = { wides: 0, noballs: 0, byes: 0, legbyes: 0, total: 0 };
  const extraKeys = { wide: 'wides', noball: 'noballs', bye: 'byes', legbye: 'legbyes' };
  const fallOfWickets = [];
  let score = 0;
  let legal = 0;

  const batter = (name) => {
    if (!batters.has(name)) batters.set(name, { name, runs: 0, balls: 0, fours: 0, sixes: 0, dismissal: 'not out' });
    return batters.get(name);
  };

  for (const ball of balls) {
    score += ball.runs_batter + ball.extras;
    if (isLegal(ball)) legal += 1;
    if (ball.extra_type) {
      extras[extraKeys[ball.extra_type]] += ball.extras;
      extras.total += ball.extras;
    }

    const striker = batter(ball.batter);
    striker.runs += ball.runs_batter;
    if (ball.extra_type !== 'wide') striker.balls += 1;
    if (ball.runs_batter === 4) striker.fours += 1;
    if (ball.runs_batter === 6) striker.sixes += 1;

    if (!bowlers.has(ball.bowler)) bowlers.set(ball.bowler, { name: ball.bowler, legal: 0, maidens: 0, runs: 0, wickets: 0 });
    const bowler = bowlers.get(ball.bowler);
    bowler.runs += conceded(ball);
    if (isLegal(ball)) bowler.legal += 1;

    const key = `${ball.over_no}:${ball.bowler}`;
    const over = overs.get(key) ?? { legal: 0, runs: 0 };
    over.legal += isLegal(ball) ? 1 : 0;
    over.runs += conceded(ball);
    overs.set(key, over);
    if (isLegal(ball) && over.legal === 6 && over.runs === 0) bowler.maidens += 1;

    if (ball.is_wicket) {
      batter(ball.player_out).dismissal = dismissal(ball);
      if (ball.wicket_type !== 'run out') bowler.wickets += 1;
      fallOfWickets.push({
        wicketNumber: fallOfWickets.length + 1, score, over: oversText(legal), playerOut: ball.player_out,
      });
    }
  }

  return {
    batting: [...batters.values()].map((b) => ({ ...b, strikeRate: rate(b.runs, b.balls, 100) })),
    bowling: [...bowlers.values()].map(({ legal: bowled, name, maidens, runs, wickets }) => ({
      name, overs: oversText(bowled), maidens, runs, wickets, economy: rate(runs, bowled, 6),
    })),
    extras,
    fallOfWickets,
  };
};

export const matchScorecard = (match, balls) => [1, 2].flatMap((innings) => {
  const own = balls.filter((ball) => ball.innings === innings);
  if (!own.length) return [];
  const [battingTeam, bowlingTeam] = innings === 1 ? [match.team_a, match.team_b] : [match.team_b, match.team_a];
  const { runs, wickets, overs, runRate } = computeScore(own);
  return [{ innings, battingTeam, bowlingTeam, runs, wickets, overs, runRate, ...inningsScorecard(own) }];
});
