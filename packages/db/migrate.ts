import { createClient } from 'pg';

const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://enterprisex:enterprisex@localhost:5432/enterprisex';

const migrationDir = process.env.MIGRATION_DIR || './packages/db/migrations';

/**
 * Extract the numeric version prefix from a migration filename.
 * Expected format: `NNNN_description.sql` where NNNN is a zero-padded number.
 * Returns null if the filename does not match the expected pattern.
 */
function extractVersion(filename: string): number | null {
  const match = filename.match(/^(\d+)_/);
  return match ? parseInt(match[1], 10) : null;
}

/**
 * Validate that migration files follow a sequential numbering scheme with no gaps.
 * Throws if any file lacks a version prefix or if versions have gaps.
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

  // Sort by version
  migrations.sort((a, b) => a.version - b.version);

  // Check for duplicates
  const versions = migrations.map(m => m.version);
  const dupes = versions.filter((v, i) => versions.indexOf(v) !== i);
  if (dupes.length > 0) {
    throw new Error(`Duplicate migration version numbers detected: ${dupes.join(', ')}`);
  }

  // Check for sequential numbering starting at 1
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
  const allFiles = fs.readdirSync(migrationDir);

  // Validate migration sequencing before applying anything
  validateMigrationSequence(allFiles);

  // Filter and sort pending migrations by version
  const pendingMigrations = allFiles
    .filter((file) => file.endsWith('.sql') && !appliedVersions.has(file))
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

runMigrations().catch(err => {
  console.error(err);
  process.exit(1);
});
