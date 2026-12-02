import { createClient } from 'pg';

const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://enterprisex:enterprisex@localhost:5432/enterprisex';

const migrationDir = process.env.MIGRATION_DIR || './packages/db/migrations';

async function runMigrations() {
  const client = createClient({ connectionString: DATABASE_URL });
  await client.connect();

  // Create migrations tracking table
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  const { rows: applied } = await client.query('SELECT version FROM schema_migrations');
  const appliedVersions = new Set(applied.map(r => r.version));

  // Read migration files
  const fs = await import('fs');
  const path = await import('path');
  const files = fs.readdirSync(migrationDir).sort();

  for (const file of files) {
    if (!file.endsWith('.sql')) continue;
    if (appliedVersions.has(file)) continue;

    const sql = fs.readFileSync(path.join(migrationDir, file), 'utf8');
    await client.query('BEGIN');
    try {
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (version) VALUES ($1)', [file]);
      await client.query('COMMIT');
      console.log(`Applied migration: ${file}`);
    } catch (err) {
      await client.query('ROLLBACK');
      console.error(`Failed migration: ${file}`, err);
      process.exit(1);
    }
  }

  await client.end();
  console.log('Migrations complete');
}

runMigrations().catch(err => {
  console.error(err);
  process.exit(1);
});
