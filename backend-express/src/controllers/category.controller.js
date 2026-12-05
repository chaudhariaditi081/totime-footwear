const { pool } = require('../config/database');

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function slugify(value) {
  return value.normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 140)
    .replace(/-$/g, '');
}

function parseCategoryId(value) {
  const text = typeof value === 'string' ? value
    : Number.isSafeInteger(value) && value > 0 ? String(value) : null;
  if (!text || !/^[1-9]\d{0,19}$/.test(text)) return null;
  return BigInt(text) <= 18446744073709551615n ? text : null;
}

function shapeCategory(row) {
  return {
    ...row,
    id: String(row.id),
    parentCategoryId: row.parentCategoryId === null ? null : String(row.parentCategoryId),
    isActive: Boolean(row.isActive),
    ...(row.productCount === undefined ? {} : { productCount: Number(row.productCount) }),
  };
}

function validateCategoryFields(body, isCreate) {
  const errors = {};
  const allowed = new Set(['name', 'slug', 'description', 'parentCategoryId', 'isActive']);
  const unknown = Object.keys(body || {}).filter((key) => !allowed.has(key));
  if (unknown.length) errors.body = 'Only name, slug, description, parentCategoryId, and isActive are accepted.';

  let name = body?.name;
  if (name !== undefined) {
    if (typeof name !== 'string' || !name.trim()) errors.name = 'Name must not be empty.';
    else if (name.trim().length > 120) errors.name = 'Name must be 120 characters or fewer.';
    else name = name.trim();
  } else if (isCreate) {
    errors.name = 'Name is required.';
  }

  let slug = body?.slug;
  if (slug !== undefined) {
    if (typeof slug !== 'string' || !SLUG_PATTERN.test(slug.trim())) errors.slug = 'Slug must contain lowercase letters, numbers, and single hyphens.';
    else if (slug.trim().length > 140) errors.slug = 'Slug must be 140 characters or fewer.';
    else slug = slug.trim();
  } else if (isCreate && name) {
    slug = slugify(name);
    if (!slug) errors.slug = 'Provide a slug for this category name.';
  }

  let description = body?.description;
  if (description !== undefined && description !== null) {
    if (typeof description !== 'string') errors.description = 'Description must be text or null.';
    else if (Buffer.byteLength(description, 'utf8') > 60000) errors.description = 'Description is too long.';
  }

  let parentCategoryId = body?.parentCategoryId;
  if (parentCategoryId !== undefined && parentCategoryId !== null) {
    parentCategoryId = parseCategoryId(parentCategoryId);
    if (!parentCategoryId) errors.parentCategoryId = 'Parent category id must be a positive integer.';
  }

  if (body?.isActive !== undefined && typeof body.isActive !== 'boolean') {
    errors.isActive = 'isActive must be true or false.';
  }

  if (!isCreate && Object.keys(body || {}).length === 0) errors.body = 'Provide at least one category field to update.';

  return {
    errors,
    values: {
      name,
      slug,
      description,
      parentCategoryId,
      isActive: body?.isActive,
    },
  };
}

async function parentIsActive(parentId) {
  const [rows] = await pool.execute('SELECT id FROM categories WHERE id = ? AND is_active = 1 LIMIT 1', [parentId]);
  return rows.length > 0;
}

async function getCategories(_request, response, next) {
  try {
    const [categories] = await pool.query(
      `SELECT c.id, c.name, c.slug, c.description, c.parent_category_id AS parentCategoryId,
              c.is_active AS isActive, c.created_at AS createdAt, c.updated_at AS updatedAt,
              (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.is_active = 1) AS productCount
       FROM categories c
       WHERE c.is_active = 1
       ORDER BY c.name ASC, c.id ASC`,
    );
    return response.status(200).json({ status: 'success', categories: categories.map(shapeCategory) });
  } catch (error) {
    return next(error);
  }
}

async function getCategoryById(request, response, next) {
  const id = parseCategoryId(request.params.id);
  if (!id) return response.status(400).json({ status: 'error', message: 'Category id must be a positive integer.' });

  try {
    const [categories] = await pool.execute(
      `SELECT c.id, c.name, c.slug, c.description, c.parent_category_id AS parentCategoryId,
              c.is_active AS isActive, c.created_at AS createdAt, c.updated_at AS updatedAt,
              (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.is_active = 1) AS productCount
       FROM categories c
       WHERE c.id = ? AND c.is_active = 1
       LIMIT 1`,
      [id],
    );
    if (categories.length === 0) return response.status(404).json({ status: 'error', message: 'Category not found.' });
    return response.status(200).json({ status: 'success', category: shapeCategory(categories[0]) });
  } catch (error) {
    return next(error);
  }
}

async function createCategory(request, response, next) {
  const body = request.body && typeof request.body === 'object' && !Array.isArray(request.body) ? request.body : {};
  const { errors, values } = validateCategoryFields(body, true);
  if (Object.keys(errors).length) return response.status(400).json({ status: 'error', message: 'Validation failed.', errors });

  try {
    if (values.parentCategoryId && !(await parentIsActive(values.parentCategoryId))) {
      return response.status(400).json({ status: 'error', message: 'Parent category does not exist or is inactive.' });
    }
    const [result] = await pool.execute(
      `INSERT INTO categories (parent_category_id, name, slug, description, is_active)
       VALUES (?, ?, ?, ?, ?)`,
      [values.parentCategoryId || null, values.name, values.slug, values.description ?? null,
        values.isActive === undefined || values.isActive ? 1 : 0],
    );
    const [rows] = await pool.execute(
      `SELECT id, name, slug, description, parent_category_id AS parentCategoryId,
              is_active AS isActive, created_at AS createdAt, updated_at AS updatedAt
       FROM categories WHERE id = ?`,
      [String(result.insertId)],
    );
    return response.status(201).json({ status: 'success', category: shapeCategory(rows[0]) });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return response.status(409).json({ status: 'error', message: 'A category with this slug already exists.' });
    return next(error);
  }
}

async function updateCategory(request, response, next) {
  const id = parseCategoryId(request.params.id);
  if (!id) return response.status(400).json({ status: 'error', message: 'Category id must be a positive integer.' });
  const body = request.body && typeof request.body === 'object' && !Array.isArray(request.body) ? request.body : {};
  const { errors, values } = validateCategoryFields(body, false);
  if (Object.keys(errors).length) return response.status(400).json({ status: 'error', message: 'Validation failed.', errors });

  try {
    const [existingRows] = await pool.execute('SELECT id, parent_category_id FROM categories WHERE id = ? LIMIT 1', [id]);
    if (existingRows.length === 0) return response.status(404).json({ status: 'error', message: 'Category not found.' });

    if (values.parentCategoryId !== undefined && values.parentCategoryId !== null) {
      if (values.parentCategoryId === id) return response.status(400).json({ status: 'error', message: 'A category cannot be its own parent.' });
      if (!(await parentIsActive(values.parentCategoryId))) return response.status(400).json({ status: 'error', message: 'Parent category does not exist or is inactive.' });
      const [descendants] = await pool.execute(
        `WITH RECURSIVE descendants AS (
           SELECT id FROM categories WHERE parent_category_id = ?
           UNION ALL
           SELECT c.id FROM categories c INNER JOIN descendants d ON c.parent_category_id = d.id
         )
         SELECT id FROM descendants WHERE id = ? LIMIT 1`,
        [id, values.parentCategoryId],
      );
      if (descendants.length > 0) return response.status(400).json({ status: 'error', message: 'A category cannot be moved beneath one of its descendants.' });
    }

    const assignments = [];
    const parameters = [];
    const fields = [
      ['name', 'name'],
      ['slug', 'slug'],
      ['description', 'description'],
      ['parentCategoryId', 'parent_category_id'],
      ['isActive', 'is_active'],
    ];
    for (const [input, column] of fields) {
      if (Object.hasOwn(body, input)) {
        assignments.push(`\`${column}\` = ?`);
        parameters.push(input === 'parentCategoryId' ? (values.parentCategoryId ?? null)
          : input === 'description' ? (values.description ?? null)
            : input === 'isActive' ? (values.isActive ? 1 : 0) : values[input]);
      }
    }
    if (assignments.length === 0) return response.status(400).json({ status: 'error', message: 'No category fields to update.' });

    await pool.execute(`UPDATE categories SET ${assignments.join(', ')} WHERE id = ?`, [...parameters, id]);
    const [rows] = await pool.execute(
      `SELECT id, name, slug, description, parent_category_id AS parentCategoryId,
              is_active AS isActive, created_at AS createdAt, updated_at AS updatedAt
       FROM categories WHERE id = ?`,
      [id],
    );
    return response.status(200).json({ status: 'success', category: shapeCategory(rows[0]) });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return response.status(409).json({ status: 'error', message: 'A category with this slug already exists.' });
    return next(error);
  }
}

async function deactivateCategory(request, response, next) {
  const id = parseCategoryId(request.params.id);
  if (!id) return response.status(400).json({ status: 'error', message: 'Category id must be a positive integer.' });

  try {
    const [categories] = await pool.execute('SELECT id, is_active AS isActive FROM categories WHERE id = ? LIMIT 1', [id]);
    if (categories.length === 0) return response.status(404).json({ status: 'error', message: 'Category not found.' });
    const [counts] = await pool.execute('SELECT COUNT(*) AS productCount FROM products WHERE category_id = ?', [id]);
    await pool.execute('UPDATE categories SET is_active = 0 WHERE id = ?', [id]);
    return response.status(200).json({
      status: 'success',
      message: 'Category deactivated. Products and category data were preserved.',
      productCount: Number(counts[0].productCount),
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = { getCategories, getCategoryById, createCategory, updateCategory, deactivateCategory };
