import { Container, Row, Col } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { FiTrash2, FiMinus, FiPlus } from 'react-icons/fi';
import { useCart } from '../context/cartStore';
import ProductImage from '../components/product/ProductImage';

const FREE_SHIPPING_ABOVE = 999;

export default function Cart() {
  const { items, updateQty, removeItem, clearCart, total } = useCart();

  if (!items.length) {
    return (
      <Container className="py-5 text-center">
        <h3 className="fw-bold">Your cart is empty</h3>
        <p className="text-muted">Add some shoes and they will show up here.</p>
        <Link to="/shop" className="btn btn-brand">Continue Shopping</Link>
      </Container>
    );
  }

  const shipping = total >= FREE_SHIPPING_ABOVE ? 0 : 79;

  return (
    <Container className="py-4">
      <h2 className="fw-bold mb-4">Your Cart</h2>
      <Row className="g-4">
        <Col lg={8}>
          {items.map((item) => (
            <div key={`${item.id}-${item.size}-${item.colour}`} className="cart-row">
              <ProductImage src={item.image} alt={item.name} className="cart-item-media" fallbackMessage="Photo unavailable for this colour" />
              <div className="flex-grow-1">
                <div className="fw-semibold">{item.name}</div>
                <div className="small text-muted d-flex align-items-center gap-2">
                  UK {item.size}
                  <span className="dot" style={{ background: item.colour }} />
                </div>
                <div className="qty mt-2">
                  <button onClick={() => updateQty(item, -1)} aria-label="Decrease"><FiMinus /></button>
                  <span>{item.qty}</span>
                  <button onClick={() => updateQty(item, 1)} aria-label="Increase"><FiPlus /></button>
                </div>
              </div>
              <div className="text-end">
                <div className="fw-bold">₹{(item.price * item.qty).toLocaleString('en-IN')}</div>
                <button className="btn btn-link text-danger p-0 mt-2" onClick={() => removeItem(item)} aria-label="Remove">
                  <FiTrash2 />
                </button>
              </div>
            </div>
          ))}
          <button className="btn btn-link text-muted p-0 small" onClick={clearCart}>Clear cart</button>
        </Col>

        <Col lg={4}>
          <div className="summary">
            <h5 className="fw-bold mb-3">Order Summary</h5>
            <div className="d-flex justify-content-between mb-2">
              <span>Subtotal</span><span>₹{total.toLocaleString('en-IN')}</span>
            </div>
            <div className="d-flex justify-content-between mb-2">
              <span>Shipping</span><span>{shipping === 0 ? 'Free' : `₹${shipping}`}</span>
            </div>
            <hr />
            <div className="d-flex justify-content-between fw-bold fs-5 mb-3">
              <span>Total</span><span>₹{(total + shipping).toLocaleString('en-IN')}</span>
            </div>
            <p className="small text-muted mt-2 mb-0">
              Need help with your order? Contact us at hello@totime.in.
            </p>
          </div>
        </Col>
      </Row>
    </Container>
  );
}
