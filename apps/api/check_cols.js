const { Pool } = require('pg');
const p = new Pool({ connectionString: 'postgresql://enterprisex:enterprisex@localhost:5433/enterprisex' });
p.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'financial_periods' ORDER BY ordinal_position")
  .then(r => console.log('Columns:', r.rows.map(x => x.column_name).join(', ')))
  .catch(e => console.error('ERROR:', e.message))
  .finally(() => p.end());
