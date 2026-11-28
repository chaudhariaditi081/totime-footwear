import { useState, useMemo } from 'react';

const priceRanges = {
  '0-1000': [0, 1000],
  '1001-2000': [1001, 2000],
  '2001+': [2001, Infinity],
};

const empty = { categories: [], sizes: [], colours: [], prices: [] };

const matchesCategory = (product, category) => {
  const selected = category.toLowerCase().replace(/\s+(shoes|footwear)$/, '').trim();
  const productCategory = product.category.toLowerCase();
  const name = product.name.toLowerCase();
  if (selected === 'sneakers') return name.includes('sneaker');
  return selected === productCategory || name.includes(selected);
};

export default function useProductFilter(products, query = '') {
  const [filters, setFilters] = useState(empty);
  const [sort, setSort] = useState('popular');

  // add the value if missing, remove it if already selected
  const toggle = (key, value) =>
    setFilters((f) => ({
      ...f,
      [key]: f[key].includes(value) ? f[key].filter((v) => v !== value) : [...f[key], value],
    }));

  const clear = () => setFilters(empty);

  const filtered = useMemo(() => {
    let list = products.filter((p) => {
      const catOk = !filters.categories.length || filters.categories.some((category) => matchesCategory(p, category));
      const sizeOk = !filters.sizes.length || filters.sizes.some((s) => p.sizes.includes(s));
      const colOk = !filters.colours.length || filters.colours.some((c) => p.colours.includes(c));
      const priceOk =
        !filters.prices.length ||
        filters.prices.some((r) => p.price >= priceRanges[r][0] && p.price <= priceRanges[r][1]);
      const searchOk = !query || `${p.name} ${p.category}`.toLowerCase().includes(query.trim().toLowerCase());
      return catOk && sizeOk && colOk && priceOk && searchOk;
    });

    if (sort === 'low') list = [...list].sort((a, b) => a.price - b.price);
    if (sort === 'high') list = [...list].sort((a, b) => b.price - a.price);
    return list;
  }, [products, filters, sort, query]);

  return { filters, toggle, clear, sort, setSort, filtered };
}
