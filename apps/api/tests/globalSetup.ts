import { Pool } from 'pg';

process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://enterprisex:enterprisex@localhost:5433/enterprisex';
process.env.NODE_ENV = 'test';

const testEmails = [
  'admin@test.com',
  'finance@test.com',
  'sales@test.com',
  'approver@test.com',
];

export default async function globalSetup() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const client = await pool.connect();
    try {
      await client.query('DELETE FROM organizations');
      const userResult = await client.query<{ id: string }>(
        'SELECT id FROM users WHERE email = ANY($1)',
        [testEmails]
      );
      const userIds = userResult.rows.map((r) => r.id);
      if (userIds.length > 0) {
        await client.query('DELETE FROM financial_periods WHERE created_by = ANY($1)', [userIds]);
        await client.query('DELETE FROM journal_entries WHERE created_by = ANY($1) OR posted_by = ANY($1)', [userIds]);
        await client.query('DELETE FROM purchase_orders WHERE created_by = ANY($1) OR approved_by = ANY($1)', [userIds]);
        await client.query('DELETE FROM goods_receipts WHERE received_by = ANY($1)', [userIds]);
        await client.query('DELETE FROM sales_orders WHERE created_by = ANY($1) OR approved_by = ANY($1)', [userIds]);
        await client.query('DELETE FROM invoices WHERE created_by = ANY($1)', [userIds]);
        await client.query('DELETE FROM payments WHERE created_by = ANY($1)', [userIds]);
        await client.query('DELETE FROM stock_ledger WHERE created_by = ANY($1)', [userIds]);
        await client.query('DELETE FROM approvals WHERE approver_id = ANY($1)', [userIds]);
        await client.query('DELETE FROM audit_trail WHERE changed_by = ANY($1)', [userIds]);
        await client.query('DELETE FROM workflow_instances WHERE created_by = ANY($1)', [userIds]);
        await client.query('DELETE FROM users WHERE id = ANY($1)', [userIds]);
      }
    } finally {
      client.release();
    }
  } catch {
    // Ignore cleanup errors; tests may have data conflicts if DB is unavailable
  } finally {
    await pool.end();
  }
}
