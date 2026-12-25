export const isLegal = (ball) => !['wide', 'noball'].includes(ball.extra_type);

export const computeScore = (balls) => {
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  for (const ball of balls) {
    runs += ball.runs_batter + ball.extras;
    if (ball.is_wicket) wickets += 1;
    if (isLegal(ball)) legalBalls += 1;
  }
  return {
    runs,
    wickets,
    legalBalls,
    overs: `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`,
    runRate: legalBalls ? Number(((runs * 6) / legalBalls).toFixed(2)) : 0,
  };
};

export const matchScoreboard = (match, balls) => {
  const innings = [1, 2].map((number) => ({
    innings: number,
    battingTeam: number === 1 ? match.team_a : match.team_b,
    ...computeScore(balls.filter((ball) => ball.innings === number)),
  }));
  return {
    innings,
    currentInnings: match.current_innings,
    target: match.current_innings === 2 ? innings[0].runs + 1 : null,
  };
};
