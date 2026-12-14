const loadEnv = require('../config/loadEnv');
loadEnv();
const fs = require('fs');
const path = require('path');

if (process.env.DATABASE_URL_UNPOOLED) {
  process.env.DATABASE_URL = process.env.DATABASE_URL_UNPOOLED;
}

const { pool } = require('../config/db');

async function migrate() {
  const migrationPath = path.join(__dirname, '..', 'migrations', '001_neon_auth.sql');
  const sql = fs.readFileSync(migrationPath, 'utf8');

  await pool.query(sql);
  await pool.end();
  console.log('Neon migration completed successfully.');
}

migrate().catch((error) => {
  console.error('Neon migration failed:', error);
  process.exit(1);
});
