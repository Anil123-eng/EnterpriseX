import { Client } from 'pg';

const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://enterprisex:enterprisex@localhost:5433/enterprisex';
const migrationDir = process.env.MIGRATION_DIR || require('path').resolve(__dirname, 'migrations');
const command = process.argv[2] || 'up';
const count = parseInt(process.argv[3] || '1', 10);

/**
 * Extract the numeric version prefix from a migration filename.
 * Expected format: `NNNN_description.sql` where NNNN is a zero-padded number.
 */
function extractVersion(filename: string): number | null {
  const match = filename.match(/^(\d+)_/);
  return match ? parseInt(match[1], 10) : null;
}

/**
 * Validate that migration files follow a sequential numbering scheme with no gaps.
 */
function validateMigrationSequence(files: string[]): void {
  const migrations: { filename: string; version: number }[] = [];

  for (const file of files) {
    if (!file.endsWith('.sql')) continue;
    const version = extractVersion(file);
    if (version === null) {
      throw new Error(
        `Migration file "${file}" does not follow the NNNN_description.sql naming convention. ` +
          'All migrations must be prefixed with a sequential version number (e.g., 001_initial_schema.sql).'
      );
    }
    migrations.push({ filename: file, version });
  }

  migrations.sort((a, b) => a.version - b.version);

  const versions = migrations.map(m => m.version);
  const dupes = versions.filter((v, i) => versions.indexOf(v) !== i);
  if (dupes.length > 0) {
    throw new Error(`Duplicate migration version numbers detected: ${dupes.join(', ')}`);
  }

  const expectedStart = 1;
  for (let i = 0; i < migrations.length; i++) {
    const expectedVersion = expectedStart + i;
    if (migrations[i].version !== expectedVersion) {
      throw new Error(
        `Migration sequence gap detected: expected version ${expectedVersion} ` +
          `but found ${migrations[i].version} (${migrations[i].filename}). ` +
          'Migrations must be numbered sequentially without gaps.'
      );
    }
  }
}

/**
 * Get the down-migration filename for a given up-migration file.
 * e.g. 001_initial_schema.sql -> 001_initial_schema.down.sql
 */
function downFilename(upFilename: string): string {
  return upFilename.replace(/\.sql$/, '.down.sql');
}

async function runUp() {
  const client = new Client({ connectionString: DATABASE_URL });
  await client.connect();

  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  const { rows: applied } = await client.query('SELECT version FROM schema_migrations');
  const appliedVersions = new Set(applied.map(r => r.version));

  const fs = await import('fs');
  const path = await import('path');
  const allFiles = fs.readdirSync(migrationDir)
    .filter((file) => file.endsWith('.sql') && !file.endsWith('.down.sql'));

  validateMigrationSequence(allFiles);

  const pendingMigrations = allFiles
    .filter((file) => file.endsWith('.sql') && !file.endsWith('.down.sql') && !appliedVersions.has(file))
    .sort((a, b) => extractVersion(a)! - extractVersion(b)!);

  if (pendingMigrations.length === 0) {
    console.log('No pending migrations.');
    await client.end();
    return;
  }

  console.log(`Found ${pendingMigrations.length} pending migration(s).`);

  for (const file of pendingMigrations) {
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

async function runDown(steps: number) {
  const client = new Client({ connectionString: DATABASE_URL });
  await client.connect();

  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  const { rows: applied } = await client.query(
    'SELECT version FROM schema_migrations ORDER BY applied_at DESC'
  );
  const appliedVersions = applied.map(r => r.version);

  if (appliedVersions.length === 0) {
    console.log('No migrations have been applied.');
    await client.end();
    return;
  }

  const toRollback = appliedVersions.slice(0, steps);
  const fs = await import('fs');
  const path = await import('path');

  console.log(`Rolling back ${toRollback.length} migration(s): ${toRollback.join(', ')}`);

  for (const version of toRollback) {
    const downFile = downFilename(version);
    const downPath = path.join(migrationDir, downFile);

    if (!fs.existsSync(downPath)) {
      console.error(`No down migration found for ${version} (expected: ${downFile})`);
      process.exit(1);
    }

    const sql = fs.readFileSync(downPath, 'utf8');
    await client.query('BEGIN');
    try {
      await client.query(sql);
      await client.query('DELETE FROM schema_migrations WHERE version = $1', [version]);
      await client.query('COMMIT');
      console.log(`Rolled back migration: ${version}`);
    } catch (err) {
      await client.query('ROLLBACK');
      console.error(`Failed rollback: ${version}`, err);
      process.exit(1);
    }
  }

  await client.end();
  console.log('Rollback complete');
}

if (command === 'up') {
  runUp().catch(err => {
    console.error(err);
    process.exit(1);
  });
} else if (command === 'down') {
  runDown(count).catch(err => {
    console.error(err);
    process.exit(1);
  });
} else {
  console.error(`Unknown command: ${command}. Use 'up' or 'down [count]'.`);
  process.exit(1);
}
