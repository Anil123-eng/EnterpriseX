-- 002_workflow_schema.down.sql
-- Reverses migration 002_workflow_schema.sql
-- Migration 002 re-runs schema.sql (which includes workflow tables already in 001).
-- This down migration drops the workflow-specific tables that were part of 002.

DROP TRIGGER IF EXISTS trg_workflow_instances_updated_at ON workflow_instances;

DROP TABLE IF EXISTS compensation_records;
DROP TABLE IF EXISTS workflow_steps;
DROP TABLE IF EXISTS workflow_instances;

-- Remove from schema_migrations tracking handled by migrate.ts down command
