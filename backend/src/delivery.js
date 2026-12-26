import { computeScore, isLegal } from './scoreboard.js';
import { squads } from './teams.js';

const outcomes = [
  [32, {}], [32, { runs_batter: 1 }], [9, { runs_batter: 2 }], [1, { runs_batter: 3 }],
  [10, { runs_batter: 4 }], [6, { runs_batter: 6 }], [5, { is_wicket: true }],
  [3, { extras: 1, extra_type: 'wide' }], [1, { extras: 1, extra_type: 'noball' }],
  [1, { extras: 1, extra_type: 'legbye' }],
];

const pick = (list, random) => list[Math.floor(random() * list.length)];

const weighted = (random) => {
  let roll = random() * outcomes.reduce((sum, [weight]) => sum + weight, 0);
  return (outcomes.find(([weight]) => (roll -= weight) < 0) ?? outcomes[0])[1];
};

const crease = (balls, lineup) => {
  let [striker, partner] = lineup;
  let next = 2;
  let legal = 0;
  for (const ball of balls) {
    const ran = ball.extra_type === 'wide' ? ball.extras - 1
      : ['bye', 'legbye'].includes(ball.extra_type) ? ball.extras
      : ball.runs_batter;
    if (ball.is_wicket) striker = lineup[next++];
    else if (ran % 2) [striker, partner] = [partner, striker];
    if (isLegal(ball) && ++legal % 6 === 0) [striker, partner] = [partner, striker];
  }
  return striker;
};

export const createDelivery = ({ balls, battingTeam, bowlingTeam, random = Math.random }) => {
  const { legalBalls } = computeScore(balls);
  const overNo = Math.floor(legalBalls / 6) + 1;
  const { bowlers } = squads[bowlingTeam];
  const batter = crease(balls, squads[battingTeam].batters);
  const ball = {
    runs_batter: 0, extras: 0, extra_type: null, is_wicket: false,
    ...weighted(random),
  };
  const wicketType = ball.is_wicket ? pick(['bowled', 'caught', 'lbw', 'stumped'], random) : null;
  const fielder = wicketType === 'caught' ? pick(squads[bowlingTeam].batters, random)
    : wicketType === 'stumped' ? squads[bowlingTeam].keeper : null;
  return {
    ...ball,
    fielder,
    over_no: overNo,
    ball_no: (legalBalls % 6) + (isLegal(ball) ? 1 : 0),
    batter,
    bowler: bowlers[(overNo - 1) % bowlers.length],
    wicket_type: wicketType,
    player_out: ball.is_wicket ? batter : null,
  };
};

export const isInningsOver = ({ runs, wickets, legalBalls }, maxOvers, target) =>
  wickets >= 10 || legalBalls >= maxOvers * 6 || (target !== null && runs >= target);
