const { Pool } = require('@neondatabase/serverless');

const connectionString = process.env.DATABASE_URL_POOLED || process.env.DATABASE_URL;

const getDbConfigStatus = () => {
  if (!connectionString) {
    return {
      configured: false,
      usingPooled: false,
      host: null
    };
  }

  try {
    const url = new URL(connectionString);
    return {
      configured: true,
      usingPooled: url.hostname.includes('-pooler.'),
      host: url.hostname
    };
  } catch {
    return {
      configured: true,
      usingPooled: false,
      host: 'invalid-url'
    };
  }
};

if (!connectionString) {
  console.warn('DATABASE_URL is not configured. Neon Postgres requests will fail until it is set.');
}

const pool = new Pool({
  connectionString,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : undefined,
});

const query = (text, params = []) => pool.query(text, params);

const pingDatabase = async () => {
  const result = await query('SELECT NOW() AS db_time');
  return result.rows[0];
};

module.exports = { pool, query, pingDatabase, getDbConfigStatus };
