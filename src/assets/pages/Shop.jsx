import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Container, Row, Col, Pagination } from 'react-bootstrap';
import ShopBanner from '../components/shop/ShopBanner';
import FilterSidebar from '../components/shop/FilterSidebar';
import SortDropdown from '../components/shop/SortDropdown';
import ProductGrid from '../components/shop/ProductGrid';
import useProductFilter from '../hooks/useProductFilter';

const priceLabels = { '0-1000': 'Up to ₹1,000', '1000.01-2000': '₹1,000.01–₹2,000', '2000.01+': 'Above ₹2,000' };

export default function Shop() {
  const [searchParams] = useSearchParams();
  const query = searchParams.get('search') || '';
  const requestedCategory = searchParams.get('categoryId') || '';
  return <ShopCatalogue key={`${query}:${requestedCategory}`} query={query} requestedCategory={requestedCategory} />;
}

function ShopCatalogue({ query, requestedCategory }) {
  const catalogue = useProductFilter(query, requestedCategory);
  const { products, categories, filters, toggle, clear, sort, setSort, page, setPage, pagination, sizes, sizeSystem, loading, categoryLoading, error, categoryError } = catalogue;

  useEffect(() => {
    if (loading || error) return undefined;
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.dataset.shopSchema = 'true';
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'TIKE FOOTWEAR collection',
      numberOfItems: products.length,
      itemListElement: products.map((product, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: new URL(`/product/${product.id}`, window.location.origin).href,
        name: product.name,
      })),
    });
    document.head.appendChild(script);
    return () => script.remove();
  }, [products, loading, error]);

  const activeFilters = [
    ...(filters.categoryId ? [{ key: 'categories', value: filters.categoryId, label: categories.find((category) => category.id === filters.categoryId)?.name || 'Category' }] : []),
    ...(filters.size ? [{ key: 'sizes', value: filters.size, label: filters.size }] : []),
    ...(filters.priceRange ? [{ key: 'prices', value: filters.priceRange, label: priceLabels[filters.priceRange] }] : []),
  ];

  return (
    <>
      <ShopBanner />
      <Container className="py-4">
        <Row className="g-4">
          <Col lg={3}>
            <div className="shop-filter-desktop">
              <FilterSidebar filters={filters} toggle={toggle} clear={clear} categories={categories} categoryLoading={categoryLoading} categoryError={categoryError} sizes={sizes} />
            </div>
            <details className="shop-filter-mobile">
              <summary><span>Filter products</span><span>{activeFilters.length ? `${activeFilters.length} applied` : 'Category, size and price'}</span></summary>
              <div className="shop-filter-mobile-content">
                <FilterSidebar filters={filters} toggle={toggle} clear={clear} categories={categories} categoryLoading={categoryLoading} categoryError={categoryError} sizes={sizes} />
              </div>
            </details>
          </Col>
          <Col lg={9}>
            <div className="shop-results-bar d-flex justify-content-between align-items-center mb-3">
              <span className="small text-muted">
                {query ? <>Results for “{query}”: </> : null}Showing {products.length} of {pagination.total} products
              </span>
              <SortDropdown sort={sort} setSort={setSort} />
            </div>
            {activeFilters.length > 0 && <div className="filter-chips mb-3">{activeFilters.map((filter) => <button type="button" key={filter.key} className="filter-chip" onClick={() => toggle(filter.key, filter.value)}>{filter.label}<span aria-hidden="true">Ã—</span></button>)}</div>}
            {error && <div className="alert alert-danger" role="alert">Could not load products: {error}</div>}
            {loading ? <p className="text-center text-muted py-5" role="status">Loading products…</p> : !error && <ProductGrid products={products} sizeSystem={sizeSystem} selectedSize={filters.size} />}
            {!loading && !error && pagination.pages > 1 && (
              <Pagination className="justify-content-center mt-4" aria-label="Product pages">
                <Pagination.Prev disabled={page <= 1} onClick={() => setPage(page - 1)} />
                {Array.from({ length: pagination.pages }, (_, index) => index + 1).filter((value) => Math.abs(value - page) <= 2 || value === 1 || value === pagination.pages).map((value, index, values) => (
                  <span key={value} className="d-flex">
                    {index > 0 && value - values[index - 1] > 1 && <Pagination.Ellipsis disabled />}
                    <Pagination.Item active={value === page} onClick={() => setPage(value)}>{value}</Pagination.Item>
                  </span>
                ))}
                <Pagination.Next disabled={page >= pagination.pages} onClick={() => setPage(page + 1)} />
              </Pagination>
            )}
          </Col>
        </Row>
      </Container>
    </>
  );
}
