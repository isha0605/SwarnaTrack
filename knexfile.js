import 'dotenv/config';

/**
 * Knex configuration. DB_NAME can be overridden (the integration tests point
 * it at TEST_DB_NAME so the dev database is never touched).
 */
const connection = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'swarnatrack',
  // DECIMAL columns come back as JS numbers, DATE columns as 'YYYY-MM-DD' strings
  decimalNumbers: true,
  dateStrings: true,
  timezone: '+05:30',
  charset: 'utf8mb4',
};

const config = {
  client: 'mysql2',
  connection,
  pool: { min: 0, max: 10 },
  migrations: { directory: './db/migrations', tableName: 'knex_migrations' },
  seeds: { directory: './db/seeds' },
};

export default config;
