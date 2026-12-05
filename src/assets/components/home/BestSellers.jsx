import { useEffect, useState } from 'react';
import { Container, Row, Col } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import ProductCard from '../product/ProductCard';
import { getProducts } from '../../services/catalogue.js';

export default function BestSellers() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    getProducts({ limit: 5, sort: 'newest' })
      .then((result) => { if (active) setProducts(result.products); })
      .catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <Container className="pb-4">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h4 className="mb-0 fw-bold">From the Collection</h4>
        <Link to="/shop" className="small text-brand text-decoration-none">View All →</Link>
      </div>
      {loading && <p className="small text-muted" role="status">Loading products…</p>}
      {error && <p className="small text-danger" role="alert">Products are temporarily unavailable.</p>}
      {!loading && !error && products.length === 0 && <p className="small text-muted">No products are available yet.</p>}
      {!loading && !error && products.length > 0 && <Row className="g-3">{products.map((product) => <Col xs={6} md={4} lg key={product.id}><ProductCard product={product} /></Col>)}</Row>}
    </Container>
  );
}
