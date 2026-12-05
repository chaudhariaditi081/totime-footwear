import { Link } from 'react-router-dom';
import { Row, Col } from 'react-bootstrap';
import { FiAward, FiFeather, FiStar, FiArrowRight } from 'react-icons/fi';
import ProductImage from '../product/ProductImage';
import { featuredShoeImage } from '../../data/siteAssets';

const points = [
  { icon: <FiAward />, label: 'Premium Quality' },
  { icon: <FiFeather />, label: 'Lightweight Design' },
  { icon: <FiStar />, label: 'All-Day Comfort' },
];

export default function OurStory() {
  return (
    <section className="story">
      <Row className="g-0 align-items-stretch">
        <Col md={6}>
          <div className="story-img"><ProductImage src={featuredShoeImage} alt="White running shoe with orange accents" loading="eager" /></div>
        </Col>
        <Col md={6} className="bg-cream d-flex align-items-center">
          <div className="p-4 p-lg-5">
            <div className="small fw-semibold text-brand text-uppercase mb-2">Our Story</div>
            <h2 className="fw-bold mb-3">More Than Just<br />Footwear</h2>
            <p className="text-muted">
              TIKE FOOTWEAR is a brand that believes in style, comfort and confidence.
              We create footwear for every step, from casual outings to special occasions.
            </p>
            <div className="d-flex gap-4 my-4">
              {points.map((p) => (
                <div key={p.label} className="text-center small">
                  <div className="fs-3 text-brand">{p.icon}</div>
                  {p.label}
                </div>
              ))}
            </div>
            <Link to="/shop" className="btn btn-dark px-4">
              Our Collection <FiArrowRight />
            </Link>
          </div>
        </Col>
      </Row>
    </section>
  );
}
