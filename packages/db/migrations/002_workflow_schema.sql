-- 002_workflow_schema.sql
-- Adds cross-module workflow orchestration tables (Assessment 07)
-- Migration sequence: 002 follows 001_initial_schema.sql
-- This migration is additive only (no breaking changes)

\ir ../schema.sql

-- Workflow tables are defined in schema.sql after the initial tables.
-- This migration file exists to demonstrate versioned, sequenced migrations.
-- Future schema changes should create new numbered migration files.
