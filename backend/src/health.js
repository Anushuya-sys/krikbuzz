export const healthCheck = (db, timeoutMs = 2000) => async (req, res) => {
  let timer;
  try {
    await Promise.race([
      db.query('SELECT 1'),
      new Promise((_, reject) => { timer = setTimeout(reject, timeoutMs, new Error('Database timeout')); }),
    ]);
    res.json({ status: 'ok' });
  } catch (err) {
    console.error('Health:', err.message);
    res.status(503).json({ status: 'unavailable' });
  } finally {
    clearTimeout(timer);
  }
};
