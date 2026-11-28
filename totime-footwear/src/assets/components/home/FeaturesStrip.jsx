import { Container, Row, Col } from 'react-bootstrap';
import { FiTruck, FiShield, FiHeadphones, FiMapPin } from 'react-icons/fi';

const items = [
  { icon: <FiTruck />, title: 'Free Shipping', text: 'On Orders Above ₹999' },
  { icon: <FiShield />, title: 'Easy Returns', text: 'Within 7 Days' },
  { icon: <FiHeadphones />, title: '24/7 Customer Support', text: 'We are here to help' },
  { icon: <FiMapPin />, title: 'Visit Our Store', text: 'Wada, Maharashtra' },
];

export default function FeaturesStrip() {
  return (
    <div className="bg-cream py-3">
      <Container>
        <Row className="g-3">
          {items.map((i) => (
            <Col xs={6} md={3} key={i.title} className="d-flex align-items-center gap-2">
              <span className="feat-icon">{i.icon}</span>
              <div>
                <div className="small fw-semibold">{i.title}</div>
                <div className="small text-muted">{i.text}</div>
              </div>
            </Col>
          ))}
        </Row>
      </Container>
    </div>
  );
}