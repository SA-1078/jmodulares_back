/**
 * Aplica las migraciones pendientes de sql/ (desde la 04) y registra cuáles ya
 * se ejecutaron. 01 a 03 crean la base inicial y se ejecutan a mano con psql.
 *   npm run migrate
 */
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

require('dotenv').config({ quiet: true });

const FIRST_MIGRATION = 4;
const SQL_DIR = path.join(__dirname, '..', 'sql');

function buildConnection() {
  const url = process.env.DATABASE_URL?.trim();
  const useSsl =
    process.env.DB_SSL === 'true' ||
    (process.env.DB_SSL !== 'false' &&
      Boolean(url?.includes('sslmode=require')));
  const ssl = useSsl ? { rejectUnauthorized: false } : false;
  if (url) return { connectionString: url, ssl };
  return {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME,
    ssl,
  };
}

async function main() {
  const files = fs
    .readdirSync(SQL_DIR)
    .filter((name) => /^\d+_.+\.sql$/.test(name))
    .filter((name) => parseInt(name, 10) >= FIRST_MIGRATION)
    .sort();

  const client = new Client(buildConnection());
  await client.connect();
  try {
    await client.query(`CREATE TABLE IF NOT EXISTS migraciones_aplicadas (
      nombre VARCHAR(200) PRIMARY KEY,
      aplicada_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
    const { rows } = await client.query(
      'SELECT nombre FROM migraciones_aplicadas',
    );
    const applied = new Set(rows.map((row) => row.nombre));
    for (const file of files.filter((name) => !applied.has(name))) {
      await client.query(fs.readFileSync(path.join(SQL_DIR, file), 'utf8'));
      await client.query(
        'INSERT INTO migraciones_aplicadas (nombre) VALUES ($1)',
        [file],
      );
      console.log(`Aplicada: ${file}`);
    }
    console.log('Base de datos al día');
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(`Error al migrar: ${err.message}`);
  process.exit(1);
});
