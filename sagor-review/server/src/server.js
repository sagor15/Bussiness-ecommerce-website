import app from './app.js';
import { env } from './config/env.js';
import { checkDatabase, pool } from './config/database.js';
import { startOrderExpiryJob } from './services/orderExpiry.js';

try {
  await checkDatabase();
  app.listen(env.PORT, () => {
    console.log(`Sagor Ventures API listening on http://localhost:${env.PORT}`);
    startOrderExpiryJob();
  });
} catch (error) {
  console.error('Could not connect to MySQL:', error.message);
  await pool.end();
  process.exit(1);
}

process.on('SIGINT', async () => { await pool.end(); process.exit(0); });
process.on('SIGTERM', async () => { await pool.end(); process.exit(0); });
