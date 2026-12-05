
const { pool } = require('../config/database');

const PRODUCT_FIELDS = new Set([
  'name', 'slug', 'description', 'categoryId', 'audience', 'material', 'price', 'compareAtPrice', 'isActive',
]);

const CATEGORY_ID_PATTERN = /^[1-9]\d{0,19}$/;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SIZE_SYSTEMS = new Set(['UK', 'US', 'EU']);

function parseId(value) {
  const text = typeof value === 'string' ? value
    : Number.isSafeInteger(value) && value > 0 ? String(value) : null;

  if (!text || !CATEGORY_ID_PATTERN.test(text)) return null;

  return BigInt(text) <= 18446744073709551615n ? text : null;
}

function slugify(value) {
  return value.normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 200)
    .replace(/-$/g, '');
}

function parseMoney(value) {
  if (typeof value !== 'number' && typeof value !== 'string') return null;

  const text = String(value).trim();

  if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(text)) return null;

  return Number(text).toFixed(2);
}

function validateProductBody(body, isCreate) {
  const errors = {};
  const keys = Object.keys(body || {});

  if (keys.some((key) => !PRODUCT_FIELDS.has(key))) {
    errors.body = 'Unsupported product field. Use only the documented product fields.';
  }

  if (!isCreate && keys.length === 0) {
    errors.body = 'Provide at least one product field to update.';
  }

  let name = body?.name;

  if (name !== undefined) {
    if (typeof name !== 'string' || !name.trim()) {
      errors.name = 'Name must not be empty.';
    } else if (name.trim().length > 180) {
      errors.name = 'Name must be 180 characters or fewer.';
    } else {
      name = name.trim();
    }
  } else if (isCreate) {
    errors.name = 'Name is required.';
  }

  let slug = body?.slug;

  if (slug !== undefined) {
    if (typeof slug !== 'string' || !SLUG_PATTERN.test(slug.trim())) {
      errors.slug = 'Slug must contain lowercase letters, numbers, and single hyphens.';
    } else if (slug.trim().length > 200) {
      errors.slug = 'Slug must be 200 characters or fewer.';
    } else {
      slug = slug.trim();
    }
  } else if (isCreate && name) {
    slug = slugify(name);

    if (!slug) {
      errors.slug = 'Provide a slug for this product name.';
    }
  }

  let description = body?.description;

  if (description !== undefined && description !== null) {
    if (typeof description !== 'string') {
      errors.description = 'Description must be text or null.';
    } else if (Buffer.byteLength(description, 'utf8') > 60000) {
      errors.description = 'Description is too long.';
    }
  }

  let categoryId = body?.categoryId;

  if (categoryId !== undefined && categoryId !== null) {
    categoryId = parseId(categoryId);

    if (!categoryId) {
      errors.categoryId = 'Category id must be a positive integer or null.';
    }
  }

  let audience = body?.audience;

  if (audience !== undefined && audience !== null) {
    if (typeof audience !== 'string' || audience.trim().length === 0 || audience.trim().length > 24) {
      errors.audience = 'Audience must be 1 to 24 characters or null.';
    } else {
      audience = audience.trim();
    }
  }

  let material = body?.material;

  if (material !== undefined && material !== null) {
    if (typeof material !== 'string' || material.trim().length === 0 || material.trim().length > 120) {
      errors.material = 'Material must be 1 to 120 characters or null.';
    } else {
      material = material.trim();
    }
  }

  let price;

  if (body?.price !== undefined) {
    price = parseMoney(body.price);

    if (price === null) {
      errors.price = 'Price must be a non-negative amount with at most two decimal places.';
    }
  } else if (isCreate) {
    errors.price = 'Price is required.';
  }

  let compareAtPrice;

  if (body?.compareAtPrice !== undefined) {
    compareAtPrice = body.compareAtPrice === null ? null : parseMoney(body.compareAtPrice);

    if (body.compareAtPrice !== null && compareAtPrice === null) {
      errors.compareAtPrice = 'Compare-at price must be null or a non-negative amount with at most two decimal places.';
    }
  }

  if (body?.isActive !== undefined && typeof body.isActive !== 'boolean') {
    errors.isActive = 'isActive must be true or false.';
  }

  return {
    errors,
    values: {
      name,
      slug,
      description,
      categoryId,
      audience,
      material,
      price,
      compareAtPrice,
      isActive: body?.isActive,
    },
  };
}

function validateListQuery(query) {
  const errors = {};

  const allowed = new Set([
    'search',
    'categoryId',
    'priceMin',
    'priceMax',
    'size',
    'sizeSystem',
    'color',
    'sort',
    'page',
    'limit',
  ]);

  const entries = {};

  for (const [key, value] of Object.entries(query)) {
    if (!allowed.has(key)) {
      errors.query = `Unsupported query parameter: ${key}.`;
    } else if (typeof value !== 'string') {
      errors[key] = 'Provide this query parameter once as a string.';
    } else {
      entries[key] = value.trim();
    }
  }

  if (entries.search && entries.search.length > 120) {
    errors.search = 'Search must be 120 characters or fewer.';
  }

  if (entries.categoryId && !parseId(entries.categoryId)) {
    errors.categoryId = 'Category id must be a positive integer.';
  }

  for (const key of ['priceMin', 'priceMax']) {
    if (entries[key] !== undefined && parseMoney(entries[key]) === null) {
      errors[key] = 'Price must be a non-negative amount with at most two decimal places.';
    }
  }

  if (
    entries.priceMin !== undefined &&
    entries.priceMax !== undefined &&
    parseMoney(entries.priceMin) !== null &&
    parseMoney(entries.priceMax) !== null &&
    Number(entries.priceMin) > Number(entries.priceMax)
  ) {
    errors.priceMin = 'priceMin cannot be greater than priceMax.';
  }

  if (entries.size !== undefined) {
    if (
      !/^\d{1,2}(?:\.\d)?$/.test(entries.size) ||
      Number(entries.size) <= 0 ||
      Number(entries.size) > 99.9
    ) {
      errors.size = 'Size must be a positive number with at most one decimal place.';
    }
  }

  if (entries.sizeSystem !== undefined) {
    entries.sizeSystem = entries.sizeSystem.toUpperCase();

    if (!SIZE_SYSTEMS.has(entries.sizeSystem)) {
      errors.sizeSystem = 'sizeSystem must be UK, US, or EU.';
    }

    if (entries.size === undefined) {
      errors.sizeSystem = 'sizeSystem can only be used with size.';
    }
  }

  if (entries.color !== undefined && (!entries.color || entries.color.length > 60)) {
    errors.color = 'Color must be 1 to 60 characters.';
  }

  const sort = entries.sort || 'newest';

  if (!['newest', 'price_asc', 'price_desc'].includes(sort)) {
    errors.sort = 'sort must be newest, price_asc, or price_desc.';
  }

  function integerParameter(key, fallback, max) {
    const raw = entries[key];

    if (raw === undefined) return fallback;

    if (!/^\d+$/.test(raw) || Number(raw) < 1 || Number(raw) > max) {
      errors[key] = `${key} must be an integer from 1 to ${max}.`;
      return fallback;
    }

    return Number(raw);
  }

  const page = integerParameter('page', 1, 1000000);
  const limit = integerParameter('limit', 12, 50);

  return {
    errors,
    values: { ...entries, sort, page, limit },
  };
}

function shapeBaseProduct(row) {
  return {
    id: String(row.id),
    name: row.name,
    slug: row.slug,
    description: row.description,
    price: row.price,
    compareAtPrice: row.compareAtPrice,

    category: row.categoryId === null ? null : {
      id: String(row.categoryId),
      name: row.categoryName,
      slug: row.categorySlug,
    },

    sizes: [],
    colors: [],
    images: [],
    variants: [],
    availableStock: '0.00',
    isActive: Boolean(row.isActive),
  };
}

async function enrichProducts(products) {
  if (products.length === 0) return products;

  const ids = products.map((product) => product.id);
  const placeholders = ids.map(() => '?').join(', ');

  const [[sizes], [colors], [images], [stock], [variants]] = await Promise.all([
    pool.execute(
      `SELECT id, product_id AS productId, size_system AS sizeSystem, size_value AS sizeValue
       FROM product_sizes
       WHERE product_id IN (${placeholders})
       ORDER BY size_system, size_value`,
      ids,
    ),

    pool.execute(
      `SELECT id, product_id AS productId, color_name AS name, color_hex AS hex
       FROM product_colors
       WHERE product_id IN (${placeholders})
       ORDER BY color_name`,
      ids,
    ),

    pool.execute(
      `SELECT pi.id, pi.product_id AS productId, pi.product_color_id AS productColorId,
              pi.image_url AS url, pi.alt_text AS altText, pi.sort_order AS sortOrder,
              pi.is_primary AS isPrimary, pc.color_name AS colorName
       FROM product_images pi
       LEFT JOIN product_colors pc
         ON pc.id = pi.product_color_id AND pc.product_id = pi.product_id
       WHERE pi.product_id IN (${placeholders})
       ORDER BY pi.product_id, pi.is_primary DESC, pi.sort_order ASC, pi.id ASC`,
      ids,
    ),

    pool.execute(
      `SELECT product_id AS productId,
              CAST(
                COALESCE(SUM(stock_quantity - reserved_quantity), 0)
                AS DECIMAL(12,2)
              ) AS availableStock
       FROM inventory
       WHERE product_id IN (${placeholders})
       GROUP BY product_id`,
      ids,
    ),

    // Fetch stock for every individual size and colour combination.
    pool.execute(
      `SELECT
         i.product_id AS productId,
         ps.id AS sizeId,
         ps.size_system AS sizeSystem,
         ps.size_value AS sizeValue,
         pc.id AS colorId,
         pc.color_name AS colorName,
         CAST(
           GREATEST(i.stock_quantity - i.reserved_quantity, 0)
           AS DECIMAL(12,2)
         ) AS availableStock
       FROM inventory i
       INNER JOIN product_sizes ps
         ON ps.id = i.product_size_id
         AND ps.product_id = i.product_id
       INNER JOIN product_colors pc
         ON pc.id = i.product_color_id
         AND pc.product_id = i.product_id
       WHERE i.product_id IN (${placeholders})
       ORDER BY
         i.product_id,
         ps.size_system,
         ps.size_value,
         pc.color_name`,
      ids,
    ),
  ]);

  const byId = new Map(products.map((product) => [product.id, product]));

  // Add sizes, including their database IDs.
  for (const row of sizes) {
    byId.get(String(row.productId))?.sizes.push({
      id: String(row.id),
      system: row.sizeSystem,
      value: row.sizeValue,
    });
  }

  // Add colours.
  for (const row of colors) {
    byId.get(String(row.productId))?.colors.push({
      id: String(row.id),
      name: row.name,
      hex: row.hex,
    });
  }

  // Add product images.
  for (const row of images) {
    byId.get(String(row.productId))?.images.push({
      id: String(row.id),
      productColorId: row.productColorId === null
        ? null
        : String(row.productColorId),
      colorName: row.colorName,
      url: row.url,
      altText: row.altText,
      sortOrder: row.sortOrder,
      isPrimary: Boolean(row.isPrimary),
    });
  }

  // Preserve total product stock.
  for (const row of stock) {
    const product = byId.get(String(row.productId));

    if (product) {
      product.availableStock = row.availableStock;
    }
  }

  // Add individual size and colour inventory variants.
  for (const row of variants) {
    const product = byId.get(String(row.productId));

    if (product) {
      product.variants.push({
        sizeId: String(row.sizeId),
        sizeSystem: row.sizeSystem,
        sizeValue: row.sizeValue,
        colorId: String(row.colorId),
        colorName: row.colorName,
        availableStock: row.availableStock,
      });
    }
  }

  return products;
}

function buildProductWhere(filters) {
  const conditions = [
    'p.is_active = 1',
    '(p.category_id IS NULL OR c.is_active = 1)',
  ];

  const parameters = [];

  if (filters.search) {
    conditions.push('p.name LIKE ?');
    parameters.push(`%${filters.search}%`);
  }

  if (filters.categoryId) {
    conditions.push('p.category_id = ?');
    parameters.push(filters.categoryId);
  }

  if (filters.priceMin !== undefined) {
    conditions.push('p.base_price >= ?');
    parameters.push(parseMoney(filters.priceMin));
  }

  if (filters.priceMax !== undefined) {
    conditions.push('p.base_price <= ?');
    parameters.push(parseMoney(filters.priceMax));
  }

  if (filters.size !== undefined) {
    let condition = `
      EXISTS (
        SELECT 1
        FROM product_sizes ps
        WHERE ps.product_id = p.id
        AND ps.size_value = ?
    `;

    parameters.push(Number(filters.size).toFixed(1));

    if (filters.sizeSystem) {
      condition += ' AND ps.size_system = ?';
      parameters.push(filters.sizeSystem);
    }

    condition += ')';
    conditions.push(condition);
  }

  if (filters.color !== undefined) {
    conditions.push(`
      EXISTS (
        SELECT 1
        FROM product_colors pc
        WHERE pc.product_id = p.id
        AND pc.color_name LIKE ?
      )
    `);

    parameters.push(`%${filters.color}%`);
  }

  return {
    sql: conditions.join(' AND '),
    parameters,
  };
}

const baseSelect = `
  SELECT
    p.id,
    p.name,
    p.slug,
    p.description,
    p.base_price AS price,
    p.compare_at_price AS compareAtPrice,
    p.category_id AS categoryId,
    c.name AS categoryName,
    c.slug AS categorySlug,
    p.is_active AS isActive
  FROM products p
  LEFT JOIN categories c ON c.id = p.category_id
`;

async function getProducts(request, response, next) {
  const { errors, values } = validateListQuery(request.query);

  if (Object.keys(errors).length) {
    return response.status(400).json({
      status: 'error',
      message: 'Invalid product filters.',
      errors,
    });
  }

  const where = buildProductWhere(values);

  const orderBy = values.sort === 'price_asc'
    ? 'p.base_price ASC, p.id ASC'
    : values.sort === 'price_desc'
      ? 'p.base_price DESC, p.id ASC'
      : 'p.created_at DESC, p.id DESC';

  const offset = (values.page - 1) * values.limit;

  try {
    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE ${where.sql}`,
      where.parameters,
    );

    const [rows] = await pool.execute(
      `${baseSelect}
       WHERE ${where.sql}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
      [...where.parameters, values.limit, offset],
    );

    const products = await enrichProducts(rows.map(shapeBaseProduct));
    const total = Number(countRows[0].total);

    return response.status(200).json({
      status: 'success',
      products,
      pagination: {
        page: values.page,
        limit: values.limit,
        total,
        pages: Math.ceil(total / values.limit),
      },
    });
  } catch (error) {
    return next(error);
  }
}

async function getAdminProducts(request, response, next) {
  const page = Number(request.query.page || 1);
  const limit = Number(request.query.limit || 100);
  const search = typeof request.query.search === 'string' ? request.query.search.trim() : '';

  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 200 || search.length > 120) {
    return response.status(400).json({ status: 'error', message: 'Invalid product list filters.' });
  }

  const where = search ? 'WHERE p.name LIKE ? OR p.slug LIKE ?' : '';
  const parameters = search ? [`%${search}%`, `%${search}%`] : [];

  try {
    const [countRows] = await pool.execute(
      `SELECT COUNT(*) AS total FROM products p ${where}`,
      parameters,
    );
    const [rows] = await pool.execute(
      `${baseSelect} ${where} ORDER BY p.created_at DESC, p.id DESC LIMIT ? OFFSET ?`,
      [...parameters, limit, (page - 1) * limit],
    );
    const products = await enrichProducts(rows.map(shapeBaseProduct));
    const total = Number(countRows[0].total);

    return response.status(200).json({
      status: 'success',
      products,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    return next(error);
  }
}

async function getProductById(request, response, next) {
  const id = parseId(request.params.id);

  if (!id) {
    return response.status(400).json({
      status: 'error',
      message: 'Product id must be a positive integer.',
    });
  }

  try {
    const [rows] = await pool.execute(
      `${baseSelect}
       WHERE p.id = ?
       AND p.is_active = 1
       AND (p.category_id IS NULL OR c.is_active = 1)
       LIMIT 1`,
      [id],
    );

    if (rows.length === 0) {
      return response.status(404).json({
        status: 'error',
        message: 'Product not found.',
      });
    }

    const [product] = await enrichProducts(rows.map(shapeBaseProduct));

    return response.status(200).json({
      status: 'success',
      product,
    });
  } catch (error) {
    return next(error);
  }
}

function getFeaturedProducts(_request, response) {
  return response.status(501).json({
    status: 'error',
    message: 'Featured products are not supported by the current products schema.',
  });
}

async function categoryIsActive(categoryId) {
  if (categoryId === null) return true;

  const [categories] = await pool.execute(
    'SELECT id FROM categories WHERE id = ? AND is_active = 1 LIMIT 1',
    [categoryId],
  );

  return categories.length > 0;
}

async function getExistingProduct(id) {
  const [products] = await pool.execute(
    `SELECT
       id,
       category_id AS categoryId,
       name,
       slug,
       description,
       audience,
       material,
       base_price AS price,
       compare_at_price AS compareAtPrice,
       is_active AS isActive
     FROM products
     WHERE id = ?
     LIMIT 1`,
    [id],
  );

  return products[0];
}

async function writeProduct(request, response, next, isCreate) {
  const body = request.body &&
    typeof request.body === 'object' &&
    !Array.isArray(request.body)
    ? request.body
    : {};

  const { errors, values } = validateProductBody(body, isCreate);

  if (Object.keys(errors).length) {
    return response.status(400).json({
      status: 'error',
      message: 'Validation failed.',
      errors,
    });
  }

  const id = isCreate ? null : parseId(request.params.id);

  if (!isCreate && !id) {
    return response.status(400).json({
      status: 'error',
      message: 'Product id must be a positive integer.',
    });
  }

  try {
    const existing = isCreate ? null : await getExistingProduct(id);

    if (!isCreate && !existing) {
      return response.status(404).json({
        status: 'error',
        message: 'Product not found.',
      });
    }

    const nextValues = {
      name: values.name ?? existing?.name,
      slug: values.slug ?? (isCreate ? slugify(values.name) : existing?.slug),

      description: Object.hasOwn(body, 'description')
        ? (values.description ?? null)
        : existing?.description ?? null,

      categoryId: Object.hasOwn(body, 'categoryId')
        ? (values.categoryId ?? null)
        : existing?.categoryId ?? null,

      audience: Object.hasOwn(body, 'audience')
        ? (values.audience ?? null)
        : existing?.audience ?? null,

      material: Object.hasOwn(body, 'material')
        ? (values.material ?? null)
        : existing?.material ?? null,

      price: values.price ?? existing?.price,

      compareAtPrice: Object.hasOwn(body, 'compareAtPrice')
        ? values.compareAtPrice
        : existing?.compareAtPrice ?? null,

      isActive: values.isActive ??
        (isCreate ? true : Boolean(existing?.isActive)),
    };

    if (!nextValues.slug) {
      return response.status(400).json({
        status: 'error',
        message: 'Provide a slug for this product name.',
      });
    }

    if (
      nextValues.compareAtPrice !== null &&
      Number(nextValues.compareAtPrice) < Number(nextValues.price)
    ) {
      return response.status(400).json({
        status: 'error',
        message: 'compareAtPrice must be greater than or equal to price.',
      });
    }

    if (!(await categoryIsActive(nextValues.categoryId))) {
      return response.status(400).json({
        status: 'error',
        message: 'categoryId must refer to an active category or be null.',
      });
    }

    if (isCreate) {
      const [result] = await pool.execute(
        `INSERT INTO products (
           category_id,
           name,
           slug,
           description,
           audience,
           material,
           base_price,
           compare_at_price,
           is_active
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          nextValues.categoryId,
          nextValues.name,
          nextValues.slug,
          nextValues.description,
          nextValues.audience,
          nextValues.material,
          nextValues.price,
          nextValues.compareAtPrice,
          nextValues.isActive ? 1 : 0,
        ],
      );

      const [rows] = await pool.execute(
        `${baseSelect} WHERE p.id = ? LIMIT 1`,
        [String(result.insertId)],
      );

      const [product] = await enrichProducts(rows.map(shapeBaseProduct));

      return response.status(201).json({
        status: 'success',
        product,
      });
    }

    await pool.execute(
      `UPDATE products
       SET
         category_id = ?,
         name = ?,
         slug = ?,
         description = ?,
         audience = ?,
         material = ?,
         base_price = ?,
         compare_at_price = ?,
         is_active = ?
       WHERE id = ?`,
      [
        nextValues.categoryId,
        nextValues.name,
        nextValues.slug,
        nextValues.description,
        nextValues.audience,
        nextValues.material,
        nextValues.price,
        nextValues.compareAtPrice,
        nextValues.isActive ? 1 : 0,
        id,
      ],
    );

    const [rows] = await pool.execute(
      `${baseSelect} WHERE p.id = ? LIMIT 1`,
      [id],
    );

    const [product] = await enrichProducts(rows.map(shapeBaseProduct));

    return response.status(200).json({
      status: 'success',
      product,
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return response.status(409).json({
        status: 'error',
        message: 'A product with this slug already exists.',
      });
    }

    if (error.code === 'ER_NO_REFERENCED_ROW_2') {
      return response.status(400).json({
        status: 'error',
        message: 'The selected category does not exist.',
      });
    }

    return next(error);
  }
}

function createProduct(request, response, next) {
  return writeProduct(request, response, next, true);
}

function updateProduct(request, response, next) {
  return writeProduct(request, response, next, false);
}

async function deactivateProduct(request, response, next) {
  const id = parseId(request.params.id);

  if (!id) {
    return response.status(400).json({
      status: 'error',
      message: 'Product id must be a positive integer.',
    });
  }

  try {
    const [result] = await pool.execute(
      'UPDATE products SET is_active = 0 WHERE id = ?',
      [id],
    );

    if (result.affectedRows === 0) {
      const [rows] = await pool.execute(
        'SELECT id FROM products WHERE id = ? LIMIT 1',
        [id],
      );

      if (rows.length === 0) {
        return response.status(404).json({
          status: 'error',
          message: 'Product not found.',
        });
      }
    }

    return response.status(200).json({
      status: 'success',
      product: {
        id,
        isActive: false,
      },
      message: 'Product deactivated. Product details and inventory were preserved.',
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getProducts,
  getAdminProducts,
  getProductById,
  getFeaturedProducts,
  createProduct,
  updateProduct,
  deactivateProduct,
};
