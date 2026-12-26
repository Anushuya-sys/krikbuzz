export const createShutdown = ({ simulator, realtime, server, db, timeoutMs = 10000, exit = process.exit }) => {
  let closing = false;
  return async (signal) => {
    if (closing) return;
    closing = true;
    console.log(`${signal} received, shutting down`);
    const force = setTimeout(() => exit(1), timeoutMs);
    try {
      simulator.stop();
      await simulator.idle();
      realtime.close();
      await new Promise((resolve) => server.close(resolve));
      await db.end();
      clearTimeout(force);
      exit(0);
    } catch (err) {
      console.error('Shutdown:', err.message);
      exit(1);
    }
  };
};
