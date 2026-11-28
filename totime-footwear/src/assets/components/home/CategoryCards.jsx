import { Container, Row, Col } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { FiArrowRight } from 'react-icons/fi';

const cats = [
  { title: 'Men', subtitle: 'Everyday essentials', to: '/shop?for=men', number: '01' },
  { title: 'Women', subtitle: 'Style for every step', to: '/shop?for=women', number: '02' },
  { title: 'Kids', subtitle: 'Little steps, big days', to: '/shop?for=kids', number: '03' },
];

export default function CategoryCards() {
  return (
    <Container className="py-4">
      <Row className="g-3">
        {cats.map((c) => (
          <Col md={4} key={c.title}>
            <Link to={c.to} className="cat-card text-decoration-none">
              <span className="category-number">{c.number}</span>
              <div className="category-card-copy">
                <h5>{c.title}</h5>
                <p>{c.subtitle}</p>
              </div>
              <FiArrowRight className="category-arrow" />
            </Link>
          </Col>
        ))}
      </Row>
    </Container>
  );
}
