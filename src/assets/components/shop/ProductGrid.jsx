import { Row, Col } from 'react-bootstrap';
import ProductCard from '../product/ProductCard';

export default function ProductGrid({ products, sizeSystem = 'UK', selectedSize = '' }) {
  if (!products.length) {
    return <p className="text-center text-muted py-5">No products match these filters. Try clearing some.</p>;
  }
  return (
    <Row className="g-3">
      {products.map((p) => (
        <Col xs={6} md={4} xl={3} key={p.id}>
          <ProductCard product={p} sizeSystem={sizeSystem} selectedSize={selectedSize} />
        </Col>
      ))}
    </Row>
  );
}
