const { Pool } = require('pg');
const p = new Pool({ connectionString: 'postgresql://enterprisex:enterprisex@localhost:5433/enterprisex' });
p.query("ALTER TABLE financial_periods ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1")
  .then(r => console.log('Added version column:', r.command))
  .catch(e => console.error('ERROR:', e.message))
  .finally(() => p.end());
