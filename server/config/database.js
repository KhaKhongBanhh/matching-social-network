require('dotenv').config();

const config = {
  username: process.env.ACCOUNT_DB_USER || 'postgres',
  password: process.env.ACCOUNT_DB_PASS || 'postgres123',
  database: process.env.DB_NAME || 'matching_social_network',
  host: process.env.DB_HOST || (process.env.NODE_ENV === 'production' ? 'postgres' : '127.0.0.1'),
  port: parseInt(process.env.DB_PORT || (process.env.NODE_ENV === 'production' ? '5432' : '5433'), 10),
  dialect: 'postgres',
  schema: 'public',
};

module.exports = {
  development: config,
  production: config,
  test: config,
};

