require('dotenv').config();
const mysql = require('mysql2/promise');

const databaseName = process.env.DB_NAME || 'totime_footwear';
const databaseSslEnabled = process.env.DB_SSL?.toLowerCase() === 'true';
const databaseCa = process.env.DB_SSL_CA?.replace(/\\n/g, '\n').trim();
const ssl = databaseSslEnabled
  ? {
      rejectUnauthorized: true,
      ...(databaseCa ? { ca: databaseCa } : {}),
    }
  : undefined;

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: databaseName,
  ...(ssl ? { ssl } : {}),

  allowPublicKeyRetrieval: true,

  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  supportBigNumbers: true,
  bigNumberStrings: true,
});

function hasDatabaseCredentials() {
  return Boolean(process.env.DB_USER && process.env.DB_PASSWORD !== undefined);
}

module.exports = { pool, databaseName, hasDatabaseCredentials };
