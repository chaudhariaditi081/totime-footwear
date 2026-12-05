require('dotenv').config();
const { pool } = require('./src/config/database');

(async () => {
  try {
    for (const table of ['categories', 'products', 'product_sizes', 'product_colors', 'product_images', 'inventory']) {
      const [rows] = await pool.query(`SELECT COUNT(*) AS total FROM ${table}`);
      console.log(table + ':', rows[0].total);
    }

    console.log('\nInventory indexes:');
    const [indexes] = await pool.query('SHOW INDEX FROM inventory');
    console.table(indexes.map(i => ({
      key: i.Key_name,
      column: i.Column_name,
      unique: i.Non_unique === 0
    })));
  } catch (error) {
    console.error(error.message);
  } finally {
    await pool.end();
  }
})();
