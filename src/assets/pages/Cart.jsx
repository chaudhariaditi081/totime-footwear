import { Container, Row, Col } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { FiTrash2, FiMinus, FiPlus } from 'react-icons/fi';
import { useCart } from '../context/cartStore';
import { useAuth } from '../context/authContextValue.js';
import ProductImage from '../components/product/ProductImage';

export default function Cart() {
  const { items, updateQty, removeItem, clearCart, total, loading, pending, error, actionMessage, isCustomer } = useCart();
  const { loading: authLoading } = useAuth();

  if (authLoading || loading) return <Container className="py-5 text-center" role="status">Loading your cart…</Container>;
  if (!isCustomer) {
    return (
      <Container className="py-5 text-center">
        <h3 className="fw-bold">Sign in to view your cart</h3>
        <p className="text-muted">Your cart is saved to your TIKE FOOTWEAR customer account.</p>
        <Link to="/login" className="btn btn-brand me-2">Sign in</Link><Link to="/shop" className="btn btn-outline-dark">Continue Shopping</Link>
      </Container>
    );
  }

  if (error && !items.length) {
    return <Container className="py-5 text-center"><div className="alert alert-danger" role="alert">We could not load your cart: {error}</div><button className="btn btn-brand" type="button" onClick={() => window.location.reload()}>Try again</button></Container>;
  }

  if (!items.length) {
    return (
      <Container className="py-5 text-center">
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        <h3 className="fw-bold">Your cart is empty</h3>
        <p className="text-muted">Add some shoes and they will show up here.</p>
        <Link to="/shop" className="btn btn-brand">Continue Shopping</Link>
      </Container>
    );
  }

  const ignoreFailure = (operation) => operation.catch(() => {});

  return (
    <Container className="py-4">
      <h2 className="fw-bold mb-4">Your Cart</h2>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {actionMessage && <div className="alert alert-success" role="status">{actionMessage}</div>}
      <Row className="g-4">
        <Col lg={8}>
          {items.map((item) => (
            <div key={item.cartItemId} className="cart-row">
              <ProductImage src={item.image} alt={item.name} className="cart-item-media" fallbackMessage="Photo unavailable for this colour" />
              <div className="flex-grow-1">
                <div className="fw-semibold">{item.name}</div>
                <div className="small text-muted d-flex align-items-center gap-2">
                  {item.sizeSystem} {item.size}<span className="dot" style={{ background: item.colour }} title={item.colorName} aria-label={item.colorName} />{item.colorName}
                </div>
                <div className="small text-muted">₹{item.price.toLocaleString('en-IN')} each</div>
                {!item.isActive && <div className="small text-danger">This product is no longer available. Remove it to continue.</div>}
                {item.isActive && item.qty > item.availableStock && <div className="small text-danger">Only {item.availableStock} currently available.</div>}
                <div className="qty mt-2">
                  <button type="button" disabled={pending || item.qty <= 1 || !item.isActive} onClick={() => ignoreFailure(updateQty(item, -1))} aria-label="Decrease quantity"><FiMinus /></button>
                  <span>{item.qty}</span>
                  <button type="button" disabled={pending || !item.isActive || item.qty >= item.availableStock} onClick={() => ignoreFailure(updateQty(item, 1))} aria-label="Increase quantity"><FiPlus /></button>
                </div>
              </div>
              <div className="text-end">
                <div className="fw-bold">₹{item.subtotal.toLocaleString('en-IN')}</div>
                <button type="button" className="btn btn-link text-danger p-0 mt-2" disabled={pending} onClick={() => ignoreFailure(removeItem(item))} aria-label={`Remove ${item.name}`}><FiTrash2 /></button>
              </div>
            </div>
          ))}
          <button type="button" className="btn btn-link text-muted p-0 small" disabled={pending} onClick={() => ignoreFailure(clearCart())}>Clear cart</button>
        </Col>

        <Col lg={4}>
          <div className="summary">
            <h5 className="fw-bold mb-3">Order Summary</h5>
            <div className="d-flex justify-content-between mb-2"><span>Subtotal</span><span>₹{total.toLocaleString('en-IN')}</span></div>
            <div className="d-flex justify-content-between mb-2"><span>Shipping</span><span>Calculated at checkout</span></div>
            <hr />
            <div className="d-flex justify-content-between fw-bold fs-5 mb-3"><span>Cart total</span><span>₹{total.toLocaleString('en-IN')}</span></div>
            <Link to="/checkout" className="btn btn-brand w-100 mb-3">Proceed to Checkout</Link>
            <p className="small text-muted mt-2 mb-0">Shipping charges are calculated during checkout. Need help? Call <a href="tel:+919892769060">+91 98927 69060</a> or email <a href="mailto:support@tikefootwear.com">support@tikefootwear.com</a>.</p>
          </div>
        </Col>
      </Row>
    </Container>
  );
}
