import './load-env';
import app from './app';
import { pool } from './lib/db';
import { logger } from './lib/logger';

const PORT = parseInt(process.env.API_PORT || '4000', 10);

async function start() {
  try {
    await pool.query('SELECT 1');
    logger.info('Database connected');
  } catch (err) {
    logger.error('Database connection failed', { error: err instanceof Error ? err.message : String(err) });
    process.exit(1);
  }

  const server = app.listen(PORT, () => {
    logger.info(`API server listening on port ${PORT}`, { port: PORT });
  });

  const signals = ['SIGTERM', 'SIGINT'];
  signals.forEach(signal => {
    process.on(signal, () => {
      logger.info(`${signal} received, shutting down gracefully`, { signal });
      server.close(() => {
        pool.end();
        logger.info('Server closed');
      });
    });
  });
}

start();
