export const isLegal = (b) => !['wide', 'noball'].includes(b.extraType);
export const position = (b) => b.innings * 10000 + b.over * 10 + b.ball;

export const score = (balls) => {
  const runs = balls.reduce((sum, b) => sum + b.runsBatter + b.extras, 0);
  const wickets = balls.filter((b) => b.isWicket).length;
  const legal = balls.filter(isLegal).length;
  return { runs, wickets, legal, overs: `${Math.floor(legal / 6)}.${legal % 6}`, crr: legal ? ((runs * 6) / legal).toFixed(2) : '0.00' };
};

export const mark = (b) => (b.isWicket ? 'W' : b.extraType === 'wide' ? 'wd' : b.extraType === 'noball' ? 'nb' : String(b.runsBatter + b.extras));
