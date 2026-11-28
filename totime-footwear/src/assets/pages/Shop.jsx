import { Container, Row, Col } from 'react-bootstrap';
import ShopBanner from '../components/shop/ShopBanner';
import FilterSidebar from '../components/shop/FilterSidebar';
import SortDropdown from '../components/shop/SortDropdown';
import ProductGrid from '../components/shop/ProductGrid';
import useProductFilter from '../hooks/useProductFilter';
import { products } from '../data/products';
import { useSearchParams } from 'react-router-dom';

const colourNames = { '#222': 'Black', '#1c1a17': 'Black', '#fff': 'White', '#e75a9a': 'Pink', '#e8c9a8': 'Beige', '#6b4226': 'Brown', '#cf6a2b': 'Rust', '#c0392b': 'Red', '#888': 'Grey', '#999': 'Grey', '#b9a48f': 'Taupe', '#c08a55': 'Tan' };
const priceNames = { '0-1000': 'Under ₹1,000', '1001-2000': '₹1,001–₹2,000', '2001+': '₹2,001+' };

export default function Shop() {
  const [searchParams] = useSearchParams();
  const query = searchParams.get('search') || '';
  const audience = searchParams.get('for') || '';
  const { filters, toggle, clear, sort, setSort, filtered } = useProductFilter(products, query);
  const shownProducts = audience ? filtered.filter((product) => product.audience === audience) : filtered;
  const activeFilters = [
    ...filters.categories.map((value) => ({ key: 'categories', value, label: value === 'sneakers' ? 'Sneakers' : value })),
    ...filters.sizes.map((value) => ({ key: 'sizes', value, label: `Size ${value}` })),
    ...filters.colours.map((value) => ({ key: 'colours', value, label: colourNames[value] || value })),
    ...filters.prices.map((value) => ({ key: 'prices', value, label: priceNames[value] || value })),
  ];

  return (
    <>
      <ShopBanner />
      <Container className="py-4">
        <Row className="g-4">
          <Col lg={3}>
            <FilterSidebar filters={filters} toggle={toggle} clear={clear} />
          </Col>
          <Col lg={9}>
            <div className="shop-results-bar d-flex justify-content-between align-items-center mb-3">
              <span className="small text-muted">
                {query ? <>Results for “{query}”: </> : null}Showing {shownProducts.length} of {products.length} products
              </span>
              <SortDropdown sort={sort} setSort={setSort} />
            </div>
            {activeFilters.length > 0 && <div className="filter-chips mb-3">{activeFilters.map((filter) => <button type="button" key={`${filter.key}-${filter.value}`} className="filter-chip" onClick={() => toggle(filter.key, filter.value)}>{filter.label}<span aria-hidden="true">×</span></button>)}</div>}
            <ProductGrid products={shownProducts} />
          </Col>
        </Row>
      </Container>
    </>
  );
}
