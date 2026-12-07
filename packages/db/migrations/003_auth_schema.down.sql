-- 003_auth_schema.down.sql
-- Reverses migration 003_auth_schema.sql
-- Drops password reset tokens table

DROP INDEX IF EXISTS idx_password_reset_tokens_token;
DROP INDEX IF EXISTS idx_password_reset_tokens_user;
DROP TABLE IF EXISTS password_reset_tokens;
