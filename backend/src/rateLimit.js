export const createSlidingWindow = ({ limit = 5, windowMs = 10000, now = Date.now } = {}) => {
  const hits = new Map();
  return (key) => {
    const time = now();
    const recent = (hits.get(key) ?? []).filter((hit) => time - hit < windowMs);
    hits.set(key, recent);
    if (recent.length >= limit) return Math.ceil((recent[0] + windowMs - time) / 1000);
    recent.push(time);
    return 0;
  };
};
