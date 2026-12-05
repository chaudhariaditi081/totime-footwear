const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pool } = require('../config/database');
const { HttpError } = require('../utils/http-error');
const { withTransaction } = require('../utils/transaction');
const { parseId } = require('../utils/values');

const UPLOAD_DIR = path.resolve(__dirname, '../../uploads/products');
const MIME_EXTENSIONS = new Map([['image/jpeg', 'jpg'], ['image/png', 'png'], ['image/webp', 'webp']]);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function idParam(value, label) {
  const id = parseId(value);
  if (!id) throw new HttpError(400, `${label} must be a positive integer.`);
  return id;
}

function validateImageMetadata(body, allowed, requiredUrl = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'Request body must be a JSON object.');
  const unknown = Object.keys(body).find((key) => !allowed.has(key));
  if (unknown) throw new HttpError(400, `Unsupported image field: ${unknown}.`);
  let colorId = null;
  if (body.colorId !== undefined && body.colorId !== null && body.colorId !== '') {
    colorId = parseId(body.colorId);
    if (!colorId) throw new HttpError(400, 'colorId must be a positive integer or null.');
  }
  const altText = body.altText ?? null;
  if (altText !== null && (typeof altText !== 'string' || altText.trim().length > 255)) throw new HttpError(400, 'altText must be up to 255 characters or null.');
  const sortOrder = body.sortOrder === undefined ? 0 : Number(body.sortOrder);
  if (!Number.isSafeInteger(sortOrder) || sortOrder < 0 || sortOrder > 65535) throw new HttpError(400, 'sortOrder must be between 0 and 65535.');
  if (body.isPrimary !== undefined && typeof body.isPrimary !== 'boolean') throw new HttpError(400, 'isPrimary must be true or false.');
  if (requiredUrl && (typeof body.url !== 'string' || body.url.trim().length < 1 || body.url.trim().length > 2048)) throw new HttpError(400, 'url must be 1 to 2048 characters.');
  if (body.url !== undefined) {
    try { const parsed = new URL(body.url); if (!['https:', 'http:'].includes(parsed.protocol)) throw new Error(); }
    catch { throw new HttpError(400, 'url must be a valid http or https image URL.'); }
  }
  return { colorId, altText: altText?.trim() || null, sortOrder, isPrimary: body.isPrimary === true };
}

async function assertColor(connection, productId, colorId) {
  if (!colorId) return;
  const [colors] = await connection.execute('SELECT id FROM product_colors WHERE id = ? AND product_id = ?', [colorId, productId]);
  if (!colors[0]) throw new HttpError(400, 'Selected colour does not belong to this product.');
}

async function imageRows(productId) {
  const [rows] = await pool.execute(
    `SELECT pi.id, pi.product_id AS productId, pi.product_color_id AS colorId,
            pc.color_name AS colorName, pi.image_url AS url, pi.alt_text AS altText,
            pi.sort_order AS sortOrder, pi.is_primary AS isPrimary
     FROM product_images pi LEFT JOIN product_colors pc ON pc.id = pi.product_color_id
     WHERE pi.product_id = ? ORDER BY pi.is_primary DESC, pi.sort_order, pi.id`, [productId],
  );
  return rows.map((row) => ({ ...row, id: String(row.id), productId: String(row.productId), colorId: row.colorId === null ? null : String(row.colorId), isPrimary: Boolean(row.isPrimary) }));
}

async function listProductImages(request, response, next) {
  try {
    const productId = idParam(request.params.id, 'productId');
    const [products] = await pool.execute('SELECT id FROM products WHERE id = ?', [productId]);
    if (!products[0]) throw new HttpError(404, 'Product not found.');
    return response.status(200).json({ status: 'success', images: await imageRows(productId) });
  } catch (error) { return next(error); }
}

async function insertImage(productId, metadata, imageUrl) {
  return withTransaction(async (connection) => {
    const [products] = await connection.execute('SELECT id FROM products WHERE id = ? FOR UPDATE', [productId]);
    if (!products[0]) throw new HttpError(404, 'Product not found.');
    await assertColor(connection, productId, metadata.colorId);
    if (metadata.isPrimary) await connection.execute('UPDATE product_images SET is_primary = 0 WHERE product_id = ?', [productId]);
    const [maxRows] = await connection.execute('SELECT COALESCE(MAX(sort_order), -1) AS maxOrder FROM product_images WHERE product_id = ?', [productId]);
    const sortOrder = metadata.sortOrder || Number(maxRows[0].maxOrder) + 1;
    await connection.execute(
      `INSERT INTO product_images (product_id, product_color_id, image_url, alt_text, sort_order, is_primary)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [productId, metadata.colorId, imageUrl, metadata.altText, sortOrder, metadata.isPrimary ? 1 : 0],
    );
  });
}

async function addProductImage(request, response, next) {
  try {
    const productId = idParam(request.params.id, 'productId');
    const metadata = validateImageMetadata(request.body, new Set(['url', 'colorId', 'altText', 'sortOrder', 'isPrimary']), true);
    await insertImage(productId, metadata, request.body.url.trim());
    return response.status(201).json({ status: 'success', images: await imageRows(productId) });
  } catch (error) { return next(error); }
}

function hasValidImageSignature(buffer, mimeType) {
  if (mimeType === 'image/png') return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mimeType === 'image/jpeg') return buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mimeType === 'image/webp') return buffer.length > 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
  return false;
}

async function uploadProductImage(request, response, next) {
  let filePath;
  try {
    const productId = idParam(request.params.id, 'productId');
    const metadata = validateImageMetadata(request.body, new Set(['fileName', 'mimeType', 'dataBase64', 'colorId', 'altText', 'sortOrder', 'isPrimary']));
    const { mimeType, dataBase64 } = request.body;
    if (!MIME_EXTENSIONS.has(mimeType) || typeof dataBase64 !== 'string' || !dataBase64.trim()) throw new HttpError(400, 'Upload a JPEG, PNG, or WebP image.');
    const encoded = dataBase64.replace(/^data:[^,]+,/, '').replace(/\s/g, '');
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(encoded) || encoded.length > Math.ceil(MAX_IMAGE_BYTES * 4 / 3) + 8) throw new HttpError(413, 'Image must be 5 MB or smaller.');
    const buffer = Buffer.from(encoded, 'base64');
    if (!buffer.length || buffer.length > MAX_IMAGE_BYTES || !hasValidImageSignature(buffer, mimeType)) throw new HttpError(400, 'The selected file is not a valid JPEG, PNG, or WebP image.');
    const filename = `${crypto.randomUUID()}.${MIME_EXTENSIONS.get(mimeType)}`;
    await fs.mkdir(UPLOAD_DIR, { recursive: true });
    filePath = path.join(UPLOAD_DIR, filename);
    await fs.writeFile(filePath, buffer, { flag: 'wx' });
    await insertImage(productId, metadata, `/uploads/products/${filename}`);
    return response.status(201).json({ status: 'success', images: await imageRows(productId) });
  } catch (error) {
    if (filePath) await fs.unlink(filePath).catch(() => {});
    return next(error);
  }
}

async function updateProductImage(request, response, next) {
  try {
    const productId = idParam(request.params.id, 'productId');
    const imageId = idParam(request.params.imageId, 'imageId');
    const metadata = validateImageMetadata(request.body, new Set(['colorId', 'altText', 'sortOrder', 'isPrimary']));
    await withTransaction(async (connection) => {
      const [products] = await connection.execute('SELECT id FROM products WHERE id = ? FOR UPDATE', [productId]);
      if (!products[0]) throw new HttpError(404, 'Product not found.');
      const [images] = await connection.execute('SELECT id FROM product_images WHERE id = ? AND product_id = ? FOR UPDATE', [imageId, productId]);
      if (!images[0]) throw new HttpError(404, 'Product image not found.');
      await assertColor(connection, productId, metadata.colorId);
      if (metadata.isPrimary) await connection.execute('UPDATE product_images SET is_primary = 0 WHERE product_id = ?', [productId]);
      await connection.execute(
        `UPDATE product_images SET product_color_id = ?, alt_text = ?, sort_order = ?, is_primary = ?
         WHERE id = ? AND product_id = ?`,
        [metadata.colorId, metadata.altText, metadata.sortOrder, metadata.isPrimary ? 1 : 0, imageId, productId],
      );
    });
    return response.status(200).json({ status: 'success', images: await imageRows(productId) });
  } catch (error) { return next(error); }
}

async function deleteProductImage(request, response, next) {
  try {
    const productId = idParam(request.params.id, 'productId');
    const imageId = idParam(request.params.imageId, 'imageId');
    const [rows] = await pool.execute('SELECT image_url AS url FROM product_images WHERE id = ? AND product_id = ?', [imageId, productId]);
    if (!rows[0]) throw new HttpError(404, 'Product image not found.');
    await pool.execute('DELETE FROM product_images WHERE id = ? AND product_id = ?', [imageId, productId]);
    const url = rows[0].url;
    if (url.startsWith('/uploads/products/') && /^\/uploads\/products\/[0-9a-f-]+\.(jpg|png|webp)$/i.test(url)) {
      const candidate = path.resolve(UPLOAD_DIR, path.basename(url));
      if (candidate.startsWith(`${UPLOAD_DIR}${path.sep}`)) await fs.unlink(candidate).catch(() => {});
    }
    return response.status(200).json({ status: 'success', images: await imageRows(productId) });
  } catch (error) { return next(error); }
}

module.exports = { listProductImages, addProductImage, uploadProductImage, updateProductImage, deleteProductImage };
