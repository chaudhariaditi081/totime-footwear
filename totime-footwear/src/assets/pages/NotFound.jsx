import { Link } from 'react-router-dom';
import { Container } from 'react-bootstrap';

export default function NotFound() {
  return (
    <Container className="py-5 text-center">
      <h1 className="display-1 fw-bold text-brand">404</h1>
      <p className="lead">This page took a wrong step.</p>
      <Link to="/" className="btn btn-brand">Go Home</Link>
    </Container>
  );
}