-- 001_initial_schema.down.sql
-- Reverses migration 001_initial_schema.sql
-- Drops all tables in reverse dependency order to respect foreign keys

DROP TRIGGER IF EXISTS trg_workflow_instances_updated_at ON workflow_instances;
DROP TRIGGER IF EXISTS trg_module_access_updated_at ON module_access;
DROP TRIGGER IF EXISTS trg_approval_limits_updated_at ON approval_limits;
DROP TRIGGER IF EXISTS trg_warehouses_updated_at ON warehouses;
DROP TRIGGER IF EXISTS trg_departments_updated_at ON departments;
DROP TRIGGER IF EXISTS trg_branches_updated_at ON branches;
DROP TRIGGER IF EXISTS trg_organizations_updated_at ON organizations;
DROP TRIGGER IF EXISTS trg_journal_entries_updated_at ON journal_entries;
DROP TRIGGER IF EXISTS trg_financial_periods_updated_at ON financial_periods;
DROP TRIGGER IF EXISTS trg_invoices_updated_at ON invoices;
DROP TRIGGER IF EXISTS trg_sales_orders_updated_at ON sales_orders;
DROP TRIGGER IF EXISTS trg_goods_receipts_updated_at ON goods_receipts;
DROP TRIGGER IF EXISTS trg_purchase_orders_updated_at ON purchase_orders;
DROP TRIGGER IF EXISTS trg_chart_of_accounts_updated_at ON chart_of_accounts;
DROP TRIGGER IF EXISTS trg_vendors_updated_at ON vendors;
DROP TRIGGER IF EXISTS trg_roles_updated_at ON roles;
DROP TRIGGER IF EXISTS trg_users_updated_at ON users;

DROP FUNCTION IF EXISTS update_updated_at_column();

DROP TABLE IF EXISTS compensation_records;
DROP TABLE IF EXISTS workflow_steps;
DROP TABLE IF EXISTS workflow_instances;
DROP TABLE IF EXISTS approval_limits;
DROP TABLE IF EXISTS module_access;
DROP TABLE IF EXISTS warehouses;
DROP TABLE IF EXISTS departments;
DROP TABLE IF EXISTS branches;
DROP TABLE IF EXISTS organizations;
DROP TABLE IF EXISTS audit_trail;
DROP TABLE IF EXISTS approvals;
DROP TABLE IF EXISTS journal_entry_lines;
DROP TABLE IF EXISTS journal_entries;
DROP TABLE IF EXISTS idempotency_keys;
DROP TABLE IF EXISTS financial_periods;
DROP TABLE IF EXISTS payments;
DROP TABLE IF EXISTS invoices;
DROP TABLE IF EXISTS sales_order_lines;
DROP TABLE IF EXISTS sales_orders;
DROP TABLE IF EXISTS stock_ledger;
DROP TABLE IF EXISTS goods_receipt_lines;
DROP TABLE IF EXISTS goods_receipts;
DROP TABLE IF EXISTS purchase_order_lines;
DROP TABLE IF EXISTS purchase_orders;
DROP TABLE IF EXISTS vendors;
DROP TABLE IF EXISTS chart_of_accounts;
DROP TABLE IF EXISTS refresh_tokens;
DROP TABLE IF EXISTS user_roles;
DROP TABLE IF EXISTS roles;
DROP TABLE IF EXISTS users;

DROP TABLE IF EXISTS schema_migrations;
