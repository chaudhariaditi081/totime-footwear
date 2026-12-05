import { useCallback, useEffect, useMemo, useState } from 'react';
import { getCategories, getProducts } from '../services/catalogue.js';

const PRICE_RANGES = {
  '0-1000': { priceMin: 0, priceMax: 1000 },
  '1000.01-2000': { priceMin: 1000.01, priceMax: 2000 },
  '2000.01+': { priceMin: 2000.01 },
};
const EMPTY_PRODUCTS = [];

export default function useProductFilter(query = '', initialCategoryId = '') {
  const [filters, setFilters] = useState({ categoryId: initialCategoryId, size: '', sizeSystem: 'UK', priceRange: '' });
  const [sort, setSortValue] = useState('newest');
  const [page, setPageValue] = useState(1);
  const [productResult, setProductResult] = useState(null);
  const [categories, setCategories] = useState([]);
  const [categoryLoading, setCategoryLoading] = useState(true);
  const [categoryError, setCategoryError] = useState('');

  useEffect(() => {
    let active = true;
    getCategories()
      .then((result) => { if (active) setCategories(result); })
      .catch((requestError) => { if (active) setCategoryError(requestError.message); })
      .finally(() => { if (active) setCategoryLoading(false); });
    return () => { active = false; };
  }, []);

  const parameters = useMemo(() => ({
    search: query,
    categoryId: filters.categoryId,
    size: filters.size,
    sizeSystem: filters.size ? filters.sizeSystem : '',
    ...PRICE_RANGES[filters.priceRange],
    sort,
    page,
    limit: 12,
  }), [query, filters, sort, page]);

  const requestKey = JSON.stringify(parameters);
  useEffect(() => {
    let active = true;
    getProducts(parameters)
      .then((result) => {
        if (!active) return;
        setProductResult({ key: requestKey, products: result.products, pagination: result.pagination, error: '' });
      })
      .catch((requestError) => {
        if (!active) return;
        setProductResult({ key: requestKey, products: [], pagination: { page, limit: 12, total: 0, pages: 0 }, error: requestError.message });
      });
    return () => { active = false; };
  }, [parameters, page, requestKey]);

  const isCurrentResult = productResult?.key === requestKey;
  const products = isCurrentResult ? productResult.products : EMPTY_PRODUCTS;
  const pagination = isCurrentResult ? productResult.pagination : { page, limit: 12, total: 0, pages: 0 };
  const error = isCurrentResult ? productResult.error : '';
  const loading = !isCurrentResult;

  const toggle = useCallback((key, value) => {
    const field = { categories: 'categoryId', sizes: 'size', prices: 'priceRange' }[key];
    if (!field) return;
    setFilters((current) => ({ ...current, [field]: current[field] === String(value) ? '' : String(value) }));
    setPageValue(1);
  }, []);

  const setSizeSystem = useCallback((sizeSystem) => {
    setFilters((current) => ({ ...current, sizeSystem, size: '' }));
    setPageValue(1);
  }, []);

  const clear = useCallback(() => {
    setFilters({ categoryId: '', size: '', sizeSystem: 'UK', priceRange: '' });
    setPageValue(1);
  }, []);

  const setSort = useCallback((value) => { setSortValue(value); setPageValue(1); }, []);
  const setPage = useCallback((value) => setPageValue((current) => Math.max(1, Math.min(pagination.pages || 1, typeof value === 'function' ? value(current) : value))), [pagination.pages]);
  const sizes = useMemo(() => [...new Set(products.flatMap((product) => product.sizes.filter((size) => size.system === filters.sizeSystem).map((size) => String(size.value))))].sort((a, b) => Number(a) - Number(b)), [products, filters.sizeSystem]);
  return { products, categories, filters, toggle, clear, sort, setSort, page, setPage, pagination, sizes, sizeSystem: filters.sizeSystem, setSizeSystem, loading, categoryLoading, error, categoryError };
}
