import { Container, Row, Col } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import ProductCard from '../product/ProductCard';
import { products } from '../../data/products';

export default function BestSellers() {
  return (
    <Container className="pb-4">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h4 className="mb-0 fw-bold">Best Sellers</h4>
        <Link to="/shop" className="small text-brand text-decoration-none">View All →</Link>
      </div>
      <Row className="g-3">
        {products.slice(0, 5).map((p) => (
          <Col xs={6} md={4} lg key={p.id}>
            <ProductCard product={p} />
          </Col>
        ))}
      </Row>
    </Container>
  );
}