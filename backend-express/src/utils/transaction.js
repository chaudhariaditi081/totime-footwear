const { pool } = require('../config/database');

async function withTransaction(work) {
  const connection = await pool.getConnection();
  let started = false;
  try {
    await connection.beginTransaction();
    started = true;
    const result = await work(connection);
    await connection.commit();
    started = false;
    return result;
  } catch (error) {
    if (started) {
      try { await connection.rollback(); } catch { /* Preserve the original error. */ }
    }
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = { withTransaction };
