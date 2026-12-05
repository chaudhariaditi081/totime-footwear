import { useEffect, useState } from 'react';
import { Container, Row, Col } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { FiArrowRight } from 'react-icons/fi';
import { getCategories } from '../../services/catalogue.js';

export default function CategoryCards() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    getCategories()
      .then((result) => { if (active) setCategories(result); })
      .catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  if (loading || error || categories.length === 0) return <Container className="py-4">{loading && <p className="small text-muted" role="status">Loading categories…</p>}{error && <p className="small text-danger" role="alert">Categories are temporarily unavailable.</p>}{!loading && !error && categories.length === 0 && <p className="small text-muted">No categories are available yet.</p>}</Container>;

  return (
    <Container className="py-4">
      <Row className="g-3">
        {categories.map((category, index) => (
          <Col md={4} key={category.id}>
            <Link to={`/shop?categoryId=${encodeURIComponent(category.id)}`} className="cat-card text-decoration-none">
              <span className="category-number">{String(index + 1).padStart(2, '0')}</span>
              <div className="category-card-copy">
                <h5>{category.name}</h5>
                <p>{category.productCount} {category.productCount === 1 ? 'style' : 'styles'}</p>
              </div>
              <FiArrowRight className="category-arrow" />
            </Link>
          </Col>
        ))}
      </Row>
    </Container>
  );
}
