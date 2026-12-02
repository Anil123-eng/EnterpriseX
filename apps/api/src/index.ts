import app from './app';
import { pool } from './lib/db';

const PORT = parseInt(process.env.API_PORT || '4000', 10);

async function start() {
  try {
    await pool.query('SELECT 1');
    console.log('Database connected');
  } catch (err) {
    console.error('Database connection failed', err);
    process.exit(1);
  }

  const server = app.listen(PORT, () => {
    console.log(`API server listening on port ${PORT}`);
  });

  const signals = ['SIGTERM', 'SIGINT'];
  signals.forEach(signal => {
    process.on(signal, () => {
      console.log(`${signal} received, shutting down gracefully`);
      server.close(() => {
        pool.end();
        console.log('Server closed');
      });
    });
  });
}

start();
