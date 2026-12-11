'use strict';

const { NODE_ENV, DB_NAME, DB_HOST, DB_PORT, ACCOUNT_DB_USER, ACCOUNT_DB_PASS } = process.env;
if (NODE_ENV !== 'test' || DB_NAME !== 'gan_matching_m01_test' || DB_HOST !== '127.0.0.1'
  || !/^\d{5}$/.test(DB_PORT) || Number(DB_PORT) < 10000 || Number(DB_PORT) > 65535
  || !ACCOUNT_DB_USER || !ACCOUNT_DB_PASS) {
  throw new Error('Matching QA requires explicit credentials and a dedicated gan_matching_m01_test loopback database.');
}

module.exports = { test: {
  dialect: 'postgres',
  database: DB_NAME,
  host: DB_HOST,
  port: Number(DB_PORT),
  username: ACCOUNT_DB_USER,
  password: ACCOUNT_DB_PASS,
  logging: false,
} };
