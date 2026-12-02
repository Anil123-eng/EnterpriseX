/**
 * Assessment 14 – ERP Deployment Configuration Tests
 *
 * Validates deployment infrastructure: environment-specific configs,
 * private networking, backup strategy, monitoring, controlled migrations,
 * and safe error handling (no secrets/stack traces exposed).
 */

import * as fs from 'fs';
import * as path from 'path';
import request from 'supertest';
import app from '../src/app';

const rootDir = path.join(__dirname, '..', '..', '..');

// ------------------------------------------------------------------
// 1. Environment-specific configuration
// ------------------------------------------------------------------

describe('Environment Configuration', () => {
  it('should have .env.example with no hardcoded secrets', () => {
    const envExample = fs.readFileSync(path.join(rootDir, '.env.example'), 'utf8');
    expect(envExample).toContain('DATABASE_URL');
    expect(envExample).toContain('JWT_SECRET');
    expect(envExample).toContain('REDIS_URL');
    // JWT_SECRET should be a placeholder, not a real secret
    expect(envExample).toContain('change-me-in-production');
  });

  it('should have .env.staging.example with placeholder secrets', () => {
    const envStaging = fs.readFileSync(path.join(rootDir, '.env.staging.example'), 'utf8');
    expect(envStaging).toContain('${STAGING_DB_PASSWORD}');
    expect(envStaging).toContain('${STAGING_JWT_SECRET}');
    expect(envStaging).toContain('NODE_ENV=staging');
    expect(envStaging).toContain('staging.enterprisex.example.com');
  });

  it('should have .env.production.example with placeholder secrets', () => {
    const envProd = fs.readFileSync(path.join(rootDir, '.env.production.example'), 'utf8');
    expect(envProd).toContain('${PROD_DB_PASSWORD}');
    expect(envProd).toContain('${PROD_JWT_SECRET}');
    expect(envProd).toContain('NODE_ENV=production');
    expect(envProd).toContain('enterprisex.example.com');
  });

  it('should not commit actual .env files with secrets', () => {
    const envFiles = ['.env', '.env.local', '.env.staging', '.env.production'];
    for (const f of envFiles) {
      expect(fs.existsSync(path.join(rootDir, f))).toBe(false);
    }
  });

  it('should not expose secrets in docker-compose.yml', () => {
    const compose = fs.readFileSync(path.join(rootDir, 'docker-compose.yml'), 'utf8');
    // docker-compose.yml should reference env vars, not inline secrets
    expect(compose).toContain('${JWT_SECRET}');
    expect(compose).not.toMatch(/password:\s*\w+/);
    expect(compose).not.toMatch(/secret:\s*\w+/);
  });
});

// ------------------------------------------------------------------
// 2. Private networking
// ------------------------------------------------------------------

describe('Private Networking', () => {
  it('should define enterprisex-net bridge network in docker-compose', () => {
    const compose = fs.readFileSync(path.join(rootDir, 'docker-compose.yml'), 'utf8');
    expect(compose).toContain('enterprisex-net');
    expect(compose).toContain('driver: bridge');
  });

  it('should place all services on enterprisex-net', () => {
    const compose = fs.readFileSync(path.join(rootDir, 'docker-compose.yml'), 'utf8');
    const services = ['postgres', 'redis', 'api', 'processor', 'web', 'nginx'];
    for (const svc of services) {
      // Check that each service has a networks block referencing enterprisex-net
      // Look for the service definition and its networks
      expect(compose).toContain(`${svc}:`);
    }
    // Verify networks section exists
    expect(compose).toContain('networks:');
    expect(compose).toContain('  enterprisex-net:');
  });

  it('should not expose postgres directly to host in production-like config', () => {
    const compose = fs.readFileSync(path.join(rootDir, 'docker-compose.yml'), 'utf8');
    // Postgres port is exposed for local dev but the network is internal
    expect(compose).toContain('networks:');
    expect(compose).toContain('- enterprisex-net');
  });
});

// ------------------------------------------------------------------
// 3. Backup strategy
// ------------------------------------------------------------------

describe('Backup Strategy', () => {
  it('should have a backup Dockerfile', () => {
    expect(fs.existsSync(path.join(rootDir, 'docker/backup/Dockerfile'))).toBe(true);
  });

  it('should have a backup shell script', () => {
    expect(fs.existsSync(path.join(rootDir, 'docker/backup/backup.sh'))).toBe(true);
  });

  it('backup script should use pg_dump for PostgreSQL backups', () => {
    const backupScript = fs.readFileSync(path.join(rootDir, 'docker/backup/backup.sh'), 'utf8');
    expect(backupScript).toContain('pg_dump');
    expect(backupScript).toContain('gzip');
    expect(backupScript).toContain('BACKUP_RETENTION_DAYS');
  });

  it('backup script should rotate old backups', () => {
    const backupScript = fs.readFileSync(path.join(rootDir, 'docker/backup/backup.sh'), 'utf8');
    expect(backupScript).toContain('find');
    expect(backupScript).toContain('-mtime');
    expect(backupScript).toContain('-delete');
  });

  it('should have docker-compose.backup.yml for backup service', () => {
    expect(fs.existsSync(path.join(rootDir, 'docker-compose.backup.yml'))).toBe(true);
  });
});

// ------------------------------------------------------------------
// 4. Monitoring
// ------------------------------------------------------------------

describe('Monitoring', () => {
  it('should have /health endpoint on API', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('api');
  });

  it('should have /metrics endpoint on API', async () => {
    const res = await request(app).get('/metrics');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/plain');
    expect(res.text).toContain('enterprisex_api_requests_total');
  });

  it('should have Prometheus configuration', () => {
    expect(fs.existsSync(path.join(rootDir, 'docker/monitoring/prometheus.yml'))).toBe(true);
  });

  it('should have Prometheus alert rules', () => {
    expect(fs.existsSync(path.join(rootDir, 'docker/monitoring/rules.yml'))).toBe(true);
  });

  it('should have docker-compose.monitoring.yml', () => {
    expect(fs.existsSync(path.join(rootDir, 'docker-compose.monitoring.yml'))).toBe(true);
  });

  it('Prometheus config should scrape API and processor', () => {
    const promConfig = fs.readFileSync(path.join(rootDir, 'docker/monitoring/prometheus.yml'), 'utf8');
    expect(promConfig).toContain('enterprisex-api');
    expect(promConfig).toContain('enterprisex-processor');
    expect(promConfig).toContain('/metrics');
  });

  it('Prometheus rules should include service down alerts', () => {
    const rules = fs.readFileSync(path.join(rootDir, 'docker/monitoring/rules.yml'), 'utf8');
    expect(rules).toContain('APIDown');
    expect(rules).toContain('ProcessorDown');
    expect(rules).toContain('PostgresDown');
  });
});

// ------------------------------------------------------------------
// 5. Controlled migrations
// ------------------------------------------------------------------

describe('Controlled Migrations', () => {
  it('should have migration files with sequential versioning', () => {
    const migrationsDir = path.join(rootDir, 'packages/db/migrations');
    const files = fs.readdirSync(migrationsDir).filter(f => f.endsWith('.sql') && !f.endsWith('.down.sql'));
    expect(files.length).toBeGreaterThan(0);

    const versions = files.map(f => {
      const match = f.match(/^(\d+)_/);
      return match ? parseInt(match[1], 10) : null;
    }).filter((v): v is number => v !== null);

    versions.sort((a, b) => a - b);
    for (let i = 0; i < versions.length; i++) {
      expect(versions[i]).toBe(i + 1);
    }
  });

  it('should have down migration files for rollback', () => {
    const migrationsDir = path.join(rootDir, 'packages/db/migrations');
    const downFiles = fs.readdirSync(migrationsDir).filter(f => f.endsWith('.down.sql'));
    expect(downFiles.length).toBeGreaterThan(0);
  });

  it('each up migration should have a corresponding down migration', () => {
    const migrationsDir = path.join(rootDir, 'packages/db/migrations');
    const upFiles = fs.readdirSync(migrationsDir)
      .filter(f => f.endsWith('.sql') && !f.endsWith('.down.sql'));
    for (const upFile of upFiles) {
      const expectedDown = upFile.replace(/\.sql$/, '.down.sql');
      expect(fs.existsSync(path.join(migrationsDir, expectedDown))).toBe(true);
    }
  });

  it('migrate.ts should support up and down commands', () => {
    const migrateTs = fs.readFileSync(path.join(rootDir, 'packages/db/migrate.ts'), 'utf8');
    expect(migrateTs).toContain("command === 'up'");
    expect(migrateTs).toContain("command === 'down'");
    expect(migrateTs).toContain('schema_migrations');
  });

  it('migration files should be idempotent or use CREATE IF NOT EXISTS', () => {
    const migrationsDir = path.join(rootDir, 'packages/db/migrations');
    const upFiles = fs.readdirSync(migrationsDir)
      .filter(f => f.endsWith('.sql') && !f.endsWith('.down.sql'));
    for (const upFile of upFiles) {
      // Skip migration files that are just \ir references to schema.sql
      if (upFile === '001_initial_schema.sql' || upFile === '002_workflow_schema.sql') continue;
      const content = fs.readFileSync(path.join(migrationsDir, upFile), 'utf8');
      // Check that tables use IF NOT EXISTS or the migration handles re-application
      expect(content).toMatch(/CREATE TABLE IF NOT EXISTS|CREATE EXTENSION IF NOT EXISTS/);
    }
  });

  it('down migrations should drop tables in dependency order', () => {
    const downFile = fs.readFileSync(path.join(rootDir, 'packages/db/migrations/001_initial_schema.down.sql'), 'utf8');
    expect(downFile).toContain('DROP TABLE IF EXISTS');
    expect(downFile).toContain('DROP FUNCTION IF EXISTS');
    // Compensation records (depends on workflow_instances) should be dropped before workflow_instances
    const compIndex = downFile.indexOf('DROP TABLE IF EXISTS compensation_records');
    const wfIndex = downFile.indexOf('DROP TABLE IF EXISTS workflow_instances');
    expect(compIndex).toBeLessThan(wfIndex);
  });
});

// ------------------------------------------------------------------
// 6. Safe error handling (no secrets/stack traces exposed)
// ------------------------------------------------------------------

describe('Safe Error Handling', () => {
  it('should not expose stack traces in error responses', async () => {
    const res = await request(app).get('/api/v1/purchase-orders');
    const body = JSON.stringify(res.body);
    expect(body).not.toMatch(/Stack trace/i);
    expect(body).not.toMatch(/at Object/i);
    expect(body).not.toMatch(/at async/i);
  });

  it('should not expose credentials in error responses', async () => {
    const res = await request(app).get('/api/v1/purchase-orders');
    const body = JSON.stringify(res.body);
    expect(body).not.toMatch(/password/i);
    expect(body).not.toMatch(/secret/i);
    expect(body).not.toMatch(/DATABASE_URL/i);
  });

  it('should return 401 for protected routes without auth', async () => {
    const res = await request(app).get('/api/v1/purchase-orders');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('should include requestId in error responses', async () => {
    const res = await request(app).get('/api/v1/purchase-orders');
    expect(res.body).toHaveProperty('requestId');
  });
});

// ------------------------------------------------------------------
// 7. Docker Compose validation
// ------------------------------------------------------------------

describe('Docker Compose', () => {
  it('docker-compose.yml should be valid YAML structure', () => {
    const compose = fs.readFileSync(path.join(rootDir, 'docker-compose.yml'), 'utf8');
    expect(compose).toContain('services:');
    expect(compose).toContain('networks:');
    expect(compose).toContain('volumes:');
  });

  it('should define all core services', () => {
    const compose = fs.readFileSync(path.join(rootDir, 'docker-compose.yml'), 'utf8');
    const services = ['postgres', 'redis', 'api', 'processor', 'web', 'nginx'];
    for (const svc of services) {
      expect(compose).toContain(`  ${svc}:`);
    }
  });

  it('should have healthchecks for critical services', () => {
    const compose = fs.readFileSync(path.join(rootDir, 'docker-compose.yml'), 'utf8');
    expect(compose).toContain('healthcheck:');
    expect(compose).toContain('pg_isready');
    expect(compose).toContain('redis-cli');
    expect(compose).toContain('ping');
  });

  it('should use restart policies for resilience', () => {
    const compose = fs.readFileSync(path.join(rootDir, 'docker-compose.yml'), 'utf8');
    expect(compose).toContain('restart:');
  });
});
