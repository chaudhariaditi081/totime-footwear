import { useState } from 'react';
import { Container, Row, Col, Form } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import { FiArrowLeft, FiPhone } from 'react-icons/fi';
import { useCart } from '../context/cartStore';
import { useAuth } from '../context/authContextValue.js';
import { apiRequest } from '../services/api.js';
import { useStoreSettings } from '../context/storeSettings.js';

const getSavedProfile = () => {
  try {
    return JSON.parse(localStorage.getItem('totime-profile')) || {};
  } catch {
    return {};
  }
};

export default function Checkout() {
  const { items, total, clearCart } = useCart();
  const { token, user } = useAuth();
  const { settings, settingsLoaded } = useStoreSettings();
  const navigate = useNavigate();
  const profile = getSavedProfile() || {};
  const [submitting, setSubmitting] = useState(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('');
  const [upiReference, setUpiReference] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [details, setDetails] = useState({
    fullName: profile.name || '',
    email: profile.email || '',
    phone: profile.phone || '',
    address: '',
    city: '',
    state: '',
    postalCode: '',
  });
  const paymentOptions = [
    ...(settings.codEnabled ? [{ value: 'COD', title: 'Cash on Delivery', help: 'Pay when your order arrives.' }] : []),
    ...(settings.upiEnabled ? [{ value: 'UPI', title: 'Online Payment', help: 'Pay with UPI or Google Pay.' }] : []),
  ];
  const paymentMethod = paymentOptions.some((option) => option.value === selectedPaymentMethod)
    ? selectedPaymentMethod : paymentOptions[0]?.value || '';
  const freeDeliveryThreshold = settings.freeDeliveryThreshold === null ? null : Number(settings.freeDeliveryThreshold);
  const shipping = freeDeliveryThreshold !== null && total >= freeDeliveryThreshold ? 0 : Number(settings.deliveryCharge || 0);
  const grandTotal = total + shipping;

  const update = (event) => setDetails((current) => ({ ...current, [event.target.name]: event.target.value }));

  const saveOrder = async (order) => {
    let previousOrders = [];
    try {
      const savedOrders = JSON.parse(localStorage.getItem('totime-orders') || '[]');
      previousOrders = Array.isArray(savedOrders) ? savedOrders : [];
    } catch {
      previousOrders = [];
    }
    localStorage.setItem('totime-orders', JSON.stringify([order, ...previousOrders]));
    await clearCart();
    navigate(`/order-confirmation/${order.id}`);
  };

  const placeOrder = async (event) => {
    event.preventDefault();
    if (submitting) return;
    if (!token || user?.role !== 'CUSTOMER') {
      setSubmitError('Sign in with your customer account to place an order.');
      return;
    }
    setSubmitError('');
    setSubmitting(true);
    try {
      const addressResult = await apiRequest('/addresses', {
        method: 'POST',
        token,
        body: JSON.stringify({
          recipientName: details.fullName,
          phone: details.phone,
          addressLine1: details.address,
          city: details.city,
          state: details.state,
          postalCode: details.postalCode,
          countryCode: 'IN',
        }),
      });
      const orderResult = await apiRequest('/orders', {
        method: 'POST',
        token,
        body: JSON.stringify({
          shippingAddressId: addressResult.address.id,
          paymentMethod,
          ...(paymentMethod === 'UPI' ? { paymentReference: upiReference.trim() } : {}),
        }),
      });
      const saved = orderResult.order;
      await saveOrder({
        id: String(saved.id),
        orderNumber: saved.orderNumber,
        items: saved.items,
        subtotal: Number(saved.subtotal),
        shipping: Number(saved.shippingAmount),
        total: Number(saved.totalAmount),
        customer: {
          fullName: saved.customer.name,
          email: saved.customer.email,
          phone: saved.customer.phone,
          address: [details.address, details.city, details.state, details.postalCode].filter(Boolean).join(', '),
          city: details.city,
          state: details.state,
          postalCode: details.postalCode,
        },
        paymentMethod: paymentMethod === 'COD' ? 'Cash on Delivery' : 'UPI / Google Pay',
        paymentStatus: paymentMethod === 'UPI' ? 'pending_verification' : 'pending',
        upiReference: paymentMethod === 'UPI' ? upiReference.trim() : '',
        paymentNumber: paymentMethod === 'UPI' ? settings.upiId : '',
        createdAt: saved.createdAt,
      });
    } catch (requestError) {
      setSubmitError(requestError.message || 'Could not place your order. Please try again.');
      setSubmitting(false);
    }
  };

  if (!items.length) {
    return (
      <Container className="py-5 text-center">
        <h2 className="fw-bold">Your cart is empty</h2>
        <p className="text-muted">Add a pair to your bag before checkout.</p>
        <Link to="/shop" className="btn btn-brand">Shop footwear</Link>
      </Container>
    );
  }

  return (
    <Container className="py-4 py-lg-5 checkout-page">
      <Link to="/cart" className="checkout-back"><FiArrowLeft /> Back to bag</Link>
      {!settings.serviceAvailable && <div className="alert alert-warning mt-3" role="status">{settings.storeName} is not accepting orders right now.</div>}
      <div className="mb-4 mt-3">
        <span className="eyebrow">CHECKOUT</span>
        <h1 className="fw-bold mb-1">Delivery details</h1>
        <p className="text-muted mb-0">Where should we send your order?</p>
      </div>
      <Row className="g-4 align-items-start">
        <Col lg={7}>
          <section className="checkout-panel">
            <h2 className="h5 fw-bold mb-3">Contact and delivery address</h2>
            <Form onSubmit={placeOrder}>
              <Row className="g-3">
                <Col md={6}><Form.Group><Form.Label>Full name</Form.Label><Form.Control required autoComplete="name" name="fullName" value={details.fullName} onChange={update} /></Form.Group></Col>
                <Col md={6}><Form.Group><Form.Label>Mobile number for delivery</Form.Label><Form.Control required type="tel" autoComplete="tel" name="phone" value={details.phone} onChange={update} pattern="[0-9+() -]{7,20}" title="Enter a valid mobile number" /></Form.Group></Col>
                <Col xs={12}><Form.Group><Form.Label>Email address</Form.Label><Form.Control required type="email" autoComplete="email" name="email" value={details.email} onChange={update} /></Form.Group></Col>
                <Col xs={12}><Form.Group><Form.Label>House number and street</Form.Label><Form.Control required autoComplete="street-address" name="address" value={details.address} onChange={update} /></Form.Group></Col>
                <Col md={6}><Form.Group><Form.Label>City</Form.Label><Form.Control required autoComplete="address-level2" name="city" value={details.city} onChange={update} /></Form.Group></Col>
                <Col md={6}><Form.Group><Form.Label>State</Form.Label><Form.Control required autoComplete="address-level1" name="state" value={details.state} onChange={update} /></Form.Group></Col>
                <Col md={6}><Form.Group><Form.Label>PIN code</Form.Label><Form.Control required inputMode="numeric" autoComplete="postal-code" name="postalCode" value={details.postalCode} onChange={update} pattern="[0-9]{6}" title="Enter a 6-digit PIN code" maxLength={6} /></Form.Group></Col>
              </Row>
              <div className="checkout-payment mt-4">
                <h2 className="h5 fw-bold mb-2">Payment</h2>
                {paymentOptions.map((option) => <label key={option.value} className={`payment-choice ${option.value === 'UPI' ? 'mt-3' : ''} ${paymentMethod === option.value ? 'selected' : ''}`}>
                  <input className="form-check-input" type="radio" name="paymentMethod" value={option.value} checked={paymentMethod === option.value} onChange={() => setSelectedPaymentMethod(option.value)} />
                  <span><strong>{option.title}</strong><small>{option.help}</small></span>
                </label>)}
                {!paymentOptions.length && <p className="text-muted mb-0">No payment method is currently available. Please contact the store.</p>}
                {paymentMethod === 'UPI' && <div className="mt-3">
                  <p className="small mb-2">{settings.paymentInstructions}</p>
                  {settings.upiId && <p className="small mb-2">Payment contact / UPI ID: <strong>{settings.upiId}</strong>. Amount: ₹{grandTotal.toLocaleString('en-IN')}.</p>}
                  <Form.Group>
                    <Form.Label>UPI transaction reference</Form.Label>
                    <Form.Control required value={upiReference} onChange={(event) => setUpiReference(event.target.value)} maxLength={80} placeholder="Enter your payment reference" />
                  </Form.Group>
                  <Form.Text className="text-muted">Your order will stay pending until the payment is checked.</Form.Text>
                </div>}
              </div>
              {submitError && <div className="alert alert-danger mt-3 mb-0" role="alert">{submitError}{submitError.includes('Sign in') && <> <Link to="/login">Sign in</Link></>}</div>}
              <button className="btn btn-brand w-100 mt-4 py-3" type="submit" disabled={submitting || !settingsLoaded || !settings.serviceAvailable || !paymentMethod}>
                {submitting ? 'Saving order...' : `${paymentMethod === 'UPI' ? 'Record UPI payment' : 'Place order'} · ₹${grandTotal.toLocaleString('en-IN')}`}
              </button>
              <p className="checkout-secure"><FiPhone /> For support, {settings.contactPhone && <>call <a href={`tel:${settings.contactPhone}`}>{settings.contactPhone}</a></>}{settings.contactPhone && settings.supportEmail && ' or '}{settings.supportEmail && <>email <a href={`mailto:${settings.supportEmail}`}>{settings.supportEmail}</a></>}.</p>
            </Form>
          </section>
        </Col>
        <Col lg={5}>
          <aside className="summary checkout-summary">
            <h2 className="h5 fw-bold mb-3">Order summary <span className="text-muted fw-normal">({items.reduce((sum, item) => sum + item.qty, 0)} items)</span></h2>
            <div className="checkout-items">
              {items.map((item) => (
                <div className="checkout-item" key={`${item.id}-${item.size}-${item.colour}`}>
                  <span className="checkout-item-qty">{item.qty}</span>
                  <span className="flex-grow-1">{item.name}<small>UK {item.size}</small></span>
                  <strong>₹{(item.price * item.qty).toLocaleString('en-IN')}</strong>
                </div>
              ))}
            </div>
            <div className="d-flex justify-content-between mb-2"><span>Subtotal</span><span>₹{total.toLocaleString('en-IN')}</span></div>
            <div className="d-flex justify-content-between mb-2"><span>Shipping</span><span>{shipping ? `₹${shipping}` : 'Free'}</span></div>
            <hr />
            <div className="d-flex justify-content-between fw-bold fs-5"><span>Total</span><span>₹{grandTotal.toLocaleString('en-IN')}</span></div>
            <p className="small text-muted mt-3 mb-0">Estimated delivery: {settings.estimatedDeliveryDays} days.</p>
          </aside>
        </Col>
      </Row>
    </Container>
  );
}
