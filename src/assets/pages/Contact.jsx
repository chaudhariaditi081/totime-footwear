import { Container, Row, Col } from 'react-bootstrap';
import ContactInfo from '../components/contact/ContactInfo';
import StoreLocation from '../components/contact/StoreLocation';
import CustomerService from '../components/contact/CustomerService';
import CtaBanner from '../components/contact/CtaBanner';

export default function Contact() {
  return (
    <>
      <Container className="py-5">
        <Row className="g-5">
          <Col lg={3}><ContactInfo /></Col>
          <Col lg={5}><StoreLocation /></Col>
          <Col lg={4}><CustomerService /></Col>
        </Row>
      </Container>
      <CtaBanner />
    </>
  );
}
