const { pool } = require('./src/config/database');

(async () => {
  try {
    const [tables] = await pool.query(`
      SELECT TABLE_NAME
      FROM information_schema.tables
      WHERE table_schema = DATABASE()
      ORDER BY TABLE_NAME
    `);

    for (const table of tables) {
      console.log('\nTABLE:', table.TABLE_NAME);

      const [columns] = await pool.query(
        `SELECT COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_KEY, COLUMN_DEFAULT
         FROM information_schema.columns
         WHERE table_schema = DATABASE() AND table_name = ?
         ORDER BY ORDINAL_POSITION`,
        [table.TABLE_NAME]
      );

      console.table(columns);
    }
  } catch (error) {
    console.error('Inspection failed:', error.message);
  } finally {
    await pool.end();
  }
})();
