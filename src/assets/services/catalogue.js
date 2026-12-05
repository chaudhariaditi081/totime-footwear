
import { apiRequest } from './api.js';
import { products as localProducts } from '../data/products.js';

function getLocalProducts(parameters = {}) {
  const categories = [...new Set(localProducts.map((product) => product.category))];
  const categoryIds = new Map(categories.map((name) => [name, name.toLowerCase().replace(/[^a-z0-9]+/g, '-') ]));
  let products = localProducts.map((product) => {
    const colors = product.colours.map((hex, index) => ({
      id: `${product.id}-color-${index + 1}`,
      name: hex,
      hex,
    }));
    const sizes = product.sizes.map((value) => ({
      id: `${product.id}-size-${value}`,
      system: 'UK',
      value,
    }));

    return normalizeProduct({
      ...product,
      category: { id: categoryIds.get(product.category), name: product.category },
      sizes,
      colors,
      images: product.image ? [{ id: `${product.id}-image`, url: product.image, isPrimary: true }] : [],
      variants: sizes.flatMap((size) => colors.map((color) => ({
        sizeId: size.id,
        sizeSystem: size.system,
        sizeValue: size.value,
        colorId: color.id,
        colorName: color.name,
        availableStock: 0,
      }))),
      availableStock: 0,
    });
  });

  if (parameters.search) {
    const search = parameters.search.toLowerCase();
    products = products.filter((product) => product.name.toLowerCase().includes(search));
  }
  if (parameters.categoryId) products = products.filter((product) => product.category?.id === String(parameters.categoryId));
  if (parameters.priceMin !== undefined) products = products.filter((product) => product.price >= Number(parameters.priceMin));
  if (parameters.priceMax !== undefined) products = products.filter((product) => product.price <= Number(parameters.priceMax));
  if (parameters.color) products = products.filter((product) => product.colorOptions.some((color) => color.name.toLowerCase().includes(String(parameters.color).toLowerCase())));
  if (parameters.size !== undefined) products = products.filter((product) => product.sizes.some((size) => size.value === Number(parameters.size) && (!parameters.sizeSystem || size.system === parameters.sizeSystem)));
  if (parameters.sort === 'price_asc') products.sort((a, b) => a.price - b.price);
  if (parameters.sort === 'price_desc') products.sort((a, b) => b.price - a.price);

  const page = Number(parameters.page || 1);
  const limit = Number(parameters.limit || 12);
  const total = products.length;
  return {
    products: products.slice((page - 1) * limit, page * limit),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  };
}

export async function getCategories() {
  try {
    const result = await apiRequest('/categories');
    return result.categories || [];
  } catch (error) {
    if (error.status && error.status < 500) throw error;
    return [...new Set(localProducts.map((product) => product.category))].map((name) => ({
      id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      name,
      productCount: localProducts.filter((product) => product.category === name).length,
    }));
  }
}

export async function getProducts(parameters = {}) {
  const query = new URLSearchParams();

  Object.entries(parameters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      query.set(key, String(value));
    }
  });

  const suffix = query.size ? `?${query.toString()}` : '';
  let result;
  try {
    result = await apiRequest(`/products${suffix}`);
  } catch (error) {
    if (error.status && error.status < 500) {
      if (error.status !== 404) throw error;
      return { ...getLocalProducts(parameters), source: 'local-fallback' };
    }
    return { ...getLocalProducts(parameters), source: 'local-fallback' };
  }

  // Keep the storefront usable if the database is reachable but its catalogue
  // has not been restored yet.
  if (!(result.products || []).length) {
    return { ...getLocalProducts(parameters), source: 'local-fallback' };
  }

  return {
    products: (result.products || []).map(normalizeProduct),
    pagination: result.pagination || {
      page: 1,
      limit: 12,
      total: 0,
      pages: 0,
    },
  };
}

export async function getProduct(id) {
  let result;
  try {
    result = await apiRequest(`/products/${encodeURIComponent(id)}`);
  } catch (error) {
    const product = getLocalProducts({ limit: localProducts.length }).products.find((entry) => entry.id === String(id));
    if (product) return product;
    throw error;
  }

  if (!result.product) {
    const product = getLocalProducts({ limit: localProducts.length }).products.find((entry) => entry.id === String(id));
    if (product) return product;
    throw new Error('Product not found.');
  }

  return normalizeProduct(result.product);
}

export function normalizeProduct(product) {
  const colors = Array.isArray(product.colors)
    ? product.colors
    : [];

  const imageRecords = Array.isArray(product.images)
    ? product.images
    : [];

  const sizes = Array.isArray(product.sizes)
    ? product.sizes
    : [];

  const variants = Array.isArray(product.variants)
    ? product.variants
    : [];

  const primaryImage =
    imageRecords.find((image) => image.isPrimary) ||
    imageRecords[0] ||
    null;

  const primaryColor =
    colors.find((color) => color.name === primaryImage?.colorName) ||
    colors[0] ||
    null;

  const normalizedSizes = sizes.map((size) => ({
    id: String(size.id),
    system: size.system,
    value: Number(size.value),
  }));

  const normalizedColors = colors.map((color) => ({
    ...color,
    id: String(color.id),
    name: color.name,
    hex: color.hex || '',
  }));

  const normalizedVariants = variants.map((variant) => ({
    sizeId: String(variant.sizeId),
    sizeSystem: variant.sizeSystem,
    sizeValue: Number(variant.sizeValue),
    colorId: String(variant.colorId),
    colorName: variant.colorName,
    availableStock: Math.max(
      0,
      Number(variant.availableStock || 0)
    ),
  }));

  const normalizedImages = imageRecords.map((image) => ({
    ...image,
    id: String(image.id),
    productColorId:
      image.productColorId == null
        ? null
        : String(image.productColorId),
    url: image.url || '',
  }));

  return {
    ...product,

    id: String(product.id),
    price: Number(product.price),
    availableStock: Math.max(
      0,
      Number(product.availableStock || 0)
    ),

    categoryName: product.category?.name || '',

    sizes: normalizedSizes,

    colorOptions: normalizedColors,

    colours: normalizedColors.map(
      (color) => color.hex || color.name
    ),

    variants: normalizedVariants,

    imageRecords: normalizedImages,

    images: normalizedImages
      .map((image) => image.url)
      .filter(Boolean),

    image: primaryImage?.url || null,

    imageColor:
      primaryColor?.hex ||
      primaryColor?.name ||
      null,
  };
}

/**
 * Find stock for one selected size and colour.
 * Returns null if that combination does not exist.
 */
export function getVariantStock(product, size, color) {
  if (!product || !size || !color) {
    return null;
  }

  const variant = (product.variants || []).find(
    (entry) =>
      entry.sizeId === String(size.id) &&
      entry.colorId === String(color.id)
  );

  return variant
    ? variant.availableStock
    : 0;
}

/**
 * Find the image assigned to a particular colour.
 * Returns null when no colour-specific image exists.
 */
export function getColorImage(product, color) {
  if (!product || !color) {
    return null;
  }

  const imageRecords = product.imageRecords || [];
  const image = imageRecords.find(
    (entry) => entry.productColorId === String(color.id)
  ) || imageRecords.find(
    (entry) => entry.colorName?.trim().toLowerCase() === color.name?.trim().toLowerCase()
  );

  return image?.url || null;
}
