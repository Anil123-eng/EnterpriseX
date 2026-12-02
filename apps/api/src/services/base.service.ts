import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';

export interface PaginationParams {
  page?: number;
  limit?: number;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export class BaseService {
  constructor(protected pool: Pool) {}

  async paginate<T extends QueryResultRow>(
    table: string,
    where: string,
    params: unknown[],
    { page = 1, limit = 20 }: PaginationParams = {},
    orderBy = 'created_at DESC'
  ): Promise<PaginatedResult<T>> {
    const offset = (page - 1) * limit;
    const countQuery = `SELECT COUNT(*) FROM ${table} ${where ? 'WHERE ' + where : ''}`;
    const countResult = await this.pool.query(countQuery, params);
    const total = parseInt(countResult.rows[0].count as string, 10);

    const dataQuery = `
      SELECT * FROM ${table}
      ${where ? 'WHERE ' + where : ''}
      ORDER BY ${orderBy}
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;
    const dataResult = await this.pool.query<T>(dataQuery, [...params, limit, offset]);

    return {
      data: dataResult.rows as T[],
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async query<T extends QueryResultRow>(text: string, params?: unknown[]): Promise<QueryResult<T>> {
    return this.pool.query<T>(text, params);
  }

  async transaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
}
