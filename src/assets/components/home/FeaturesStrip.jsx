import { Container, Row, Col } from 'react-bootstrap';
import { FiTruck, FiShield, FiPhone, FiMail } from 'react-icons/fi';

const items = [
  { icon: <FiTruck />, title: 'Shipping Details', text: 'Pending confirmation' },
  { icon: <FiShield />, title: 'Returns & Exchanges', text: 'Details pending confirmation' },
  { icon: <FiPhone />, title: 'Call TIKE FOOTWEAR', text: '+91 98927 69060' },
  { icon: <FiMail />, title: 'Support Email', text: 'support@tikefootwear.com' },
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
