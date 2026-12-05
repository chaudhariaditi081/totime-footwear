import { Container, Row, Col } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { FiHeart } from 'react-icons/fi';
import ProductCard from '../components/product/ProductCard';
import { useCart } from '../context/cartStore';

export default function Wishlist() {
  const { wishlist } = useCart();

  return (
    <Container className="py-5 wishlist-page">
      <div className="page-heading mb-4"><span className="eyebrow">YOUR EDIT</span><h1>Saved favourites</h1><p>Keep the pairs you love close by.</p></div>
      {wishlist.length ? (
        <Row className="g-4">{wishlist.map((product) => <Col xs={6} md={4} lg={3} key={product.id}><ProductCard product={product} /></Col>)}</Row>
      ) : (
        <div className="empty-state"><FiHeart /><h2>Your wishlist is waiting</h2><p>Tap the heart on a product to save it here.</p><Link className="btn btn-brand" to="/shop">Explore the collection</Link></div>
      )}
    </Container>
  );
}
