require('dotenv').config();
const { pool } = require('./src/config/database');

const photo = id =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=85`;

const products = [
  { name: 'Classic Leather Formal', category: 'Formal', price: 2499, audience: 'men', colors: [['#222222', 'Black'], ['#6b4226', 'Brown'], ['#b9a48f', 'Beige']], sizes: [6,7,8,9,10], image: photo('photo-1576133384936-ea17c54e9fd4') },
  { name: 'Everyday Court Sneaker', category: 'Casual', price: 1999, audience: 'women', colors: [['#ffffff', 'White'], ['#222222', 'Black'], ['#b9a48f', 'Beige']], sizes: [5,6,7,8,9], image: photo('photo-1687585612091-5554b00c50a9') },
  { name: 'Velocity Running Shoe', category: 'Sports', price: 2299, audience: 'men', colors: [['#c0392b', 'Red'], ['#222222', 'Black'], ['#888888', 'Grey']], sizes: [6,7,8,9,10], image: photo('photo-1542291026-7eec264c27ff') },
  { name: 'Luna Cross Strap Sandal', category: 'Sandals', price: 1799, audience: 'women', colors: [['#e8c9a8', 'Nude'], ['#cf6a2b', 'Orange'], ['#222222', 'Black']], sizes: [5,6,7,8], image: photo('photo-1543163521-1bf539c55dd2') },
  { name: 'Sculpted Block Heel', category: 'Heels', price: 2499, audience: 'women', colors: [['#222222', 'Black'], ['#e75a9a', 'Pink'], ['#b9a48f', 'Beige']], sizes: [4,5,6,7], image: photo('photo-1596702876489-9d11e5806161') },
  { name: 'Cloud Soft Slides', category: 'Slippers', price: 999, audience: 'men', colors: [['#c08a55', 'Tan'], ['#222222', 'Black'], ['#ffffff', 'White']], sizes: [5,6,7,8,9], image: photo('photo-1790034552610-3a2234d5c3c8') },
  { name: 'Everyday Ethnic Jutti', category: 'Ethnic', price: 1699, audience: 'women', colors: [['#c08a55', 'Tan'], ['#6b4226', 'Brown'], ['#e8c9a8', 'Nude']], sizes: [5,6,7,8], image: null },
  { name: 'City Canvas Slip-On', category: 'Casual', price: 1899, audience: 'men', colors: [['#222222', 'Black'], ['#b9a48f', 'Beige'], ['#ffffff', 'White']], sizes: [6,7,8,9,10], image: photo('photo-1727561141779-99b40066fcff') }
];

(async () => {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [counts] = await connection.query(`
      SELECT
        (SELECT COUNT(*) FROM categories) AS categories,
        (SELECT COUNT(*) FROM products) AS products,
        (SELECT COUNT(*) FROM product_sizes) AS sizes,
        (SELECT COUNT(*) FROM product_colors) AS colors,
        (SELECT COUNT(*) FROM product_images) AS images,
        (SELECT COUNT(*) FROM inventory) AS inventory
    `);

    if (Object.values(counts[0]).some(Number)) {
      throw new Error('Catalogue is no longer empty. Stopping to avoid duplicate records.');
    }

    const categoryIds = {};

    for (const name of ['Formal', 'Casual', 'Sports', 'Sandals', 'Heels', 'Slippers', 'Ethnic']) {
      const slug = name.toLowerCase();

      const [result] = await connection.execute(
        'INSERT INTO categories (name, slug, is_active) VALUES (?, ?, 1)',
        [name, slug]
      );

      categoryIds[name] = result.insertId;
    }

    for (let index = 0; index < products.length; index++) {
      const p = products[index];
      const slug = p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

      const [productResult] = await connection.execute(
        `INSERT INTO products
          (category_id, name, slug, description, audience, base_price, is_active)
         VALUES (?, ?, ?, NULL, ?, ?, 1)`,
        [categoryIds[p.category], p.name, slug, p.audience, p.price]
      );

      const productId = productResult.insertId;
      const sizeIds = [];
      const colorIds = [];

      for (const size of p.sizes) {
        const [result] = await connection.execute(
          'INSERT INTO product_sizes (product_id, size_system, size_value) VALUES (?, ?, ?)',
          [productId, 'UK', size]
        );
        sizeIds.push({ id: result.insertId, value: size });
      }

      for (const [hex, colorName] of p.colors) {
        const [result] = await connection.execute(
          'INSERT INTO product_colors (product_id, color_name, color_hex) VALUES (?, ?, ?)',
          [productId, colorName, hex]
        );
        colorIds.push({ id: result.insertId, name: colorName });
      }

      if (p.image) {
        await connection.execute(
          `INSERT INTO product_images
            (product_id, product_color_id, image_url, alt_text, sort_order, is_primary)
           VALUES (?, NULL, ?, ?, 0, 1)`,
          [productId, p.image, p.name]
        );
      }

      let skuNumber = 1;

      for (const size of sizeIds) {
        for (const color of colorIds) {
          const sku = `TF-P${String(index + 1).padStart(2, '0')}-V${String(skuNumber).padStart(3, '0')}`;

          await connection.execute(
            `INSERT INTO inventory
              (product_id, product_size_id, product_color_id, sku, stock_quantity, reserved_quantity, reorder_level)
             VALUES (?, ?, ?, ?, 10, 0, 2)`,
            [productId, size.id, color.id, sku]
          );

          skuNumber++;
        }
      }

      console.log(`Added: ${p.name}`);
    }

    await connection.commit();
    console.log('\nSUCCESS: Original catalogue restored.');
  } catch (error) {
    await connection.rollback();
    console.error('\nRESTORATION FAILED:', error.message);
    console.error('Changes were rolled back.');
  } finally {
    connection.release();
    await pool.end();
  }
})();
