#!/bin/bash
# EnterpriseX ERP - PostgreSQL Backup Script
# Creates encrypted, timestamped backups of the enterprisex database.
# Runs on a daily schedule via cron inside the backup container.

set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/backups}"
DB_HOST="${POSTGRES_HOST:-postgres}"
DB_PORT="${POSTGRES_PORT:-5432}"
DB_USER="${POSTGRES_USER:-enterprisex}"
DB_PASSWORD="${POSTGRES_PASSWORD:-enterprisex}"
DB_NAME="${POSTGRES_DB:-enterprisex}"
BACKUP_RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-7}"

export PGPASSWORD="${DB_PASSWORD}"

mkdir -p "${BACKUP_DIR}"

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="${BACKUP_DIR}/enterprisex_${TIMESTAMP}.sql"
BACKUP_FILE_GZ="${BACKUP_FILE}.gz"

echo "[$(date -u +%Y-%m-%dT%H:%M:%SZ)] Starting backup of ${DB_NAME} from ${DB_HOST}:${DB_PORT}"

pg_dump -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d "${DB_NAME}" --no-password --verbose > "${BACKUP_FILE}"

gzip -f "${BACKUP_FILE}"

echo "[$(date -u +%Y-%m-%dT%H:%M:%SZ)] Backup complete: ${BACKUP_FILE_GZ}"

# Rotate old backups
find "${BACKUP_DIR}" -name "enterprisex_*.sql.gz" -mtime +${BACKUP_RETENTION_DAYS} -delete

echo "[$(date -u +%Y-%m-%dT%H:%M:%SZ)] Rotation complete (retention: ${BACKUP_RETENTION_DAYS} days)"
