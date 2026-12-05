import { useEffect, useState } from 'react';
import { Container } from 'react-bootstrap';
import { Link, useParams } from 'react-router-dom';
import { FiCheckCircle } from 'react-icons/fi';
import { useAuth } from '../context/authContextValue.js';
import { apiRequest } from '../services/api.js';

function findSavedOrder(id) {
  try { return (JSON.parse(localStorage.getItem('totime-orders') || '[]')).find((order) => order.id === id) || null; }
  catch { return null; }
}

function fromApiOrder(order) {
  const payment = order.payments?.[0];
  const address = order.shippingAddress || {};
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    items: order.items || [],
    subtotal: Number(order.subtotal || 0),
    shipping: Number(order.shippingAmount || 0),
    total: Number(order.totalAmount || 0),
    orderStatus: order.orderStatus,
    expectedDeliveryAt: order.expectedDeliveryAt,
    customer: {
      fullName: order.customer?.name || address.recipientName || '',
      email: order.customer?.email || '',
      phone: address.phone || order.customer?.phone || '',
      address: [address.addressLine1, address.addressLine2, address.locality].filter(Boolean).join(', '),
      city: address.city || '',
      state: address.state || '',
      postalCode: address.postalCode || '',
    },
    paymentMethod: order.paymentMethod === 'COD' ? 'Cash on Delivery' : order.paymentMethod === 'UPI' ? 'UPI / Google Pay' : order.paymentMethod,
    paymentStatus: order.paymentStatus === 'CAPTURED' ? 'captured' : payment?.verificationStatus === 'PENDING' ? 'pending_verification' : String(order.paymentStatus || '').toLowerCase(),
    upiReference: payment?.customerPaymentReference || '',
  };
}

export default function OrderConfirmation() {
  const { id } = useParams();
  const { token } = useAuth();
  const [order, setOrder] = useState(() => findSavedOrder(id));
  const [loadedId, setLoadedId] = useState(null);
  const [error, setError] = useState('');
  const loading = Boolean(token && loadedId !== id);

  useEffect(() => {
    let active = true;
    if (!token) return () => { active = false; };
    apiRequest(`/orders/${id}`, { token })
      .then((result) => { if (active) setOrder(fromApiOrder(result.order)); })
      .catch((requestError) => {
        if (!active) return;
        setOrder(findSavedOrder(id));
        setError(requestError.message || 'Could not load this order from your account.');
      })
      .finally(() => { if (active) setLoadedId(id); });
    return () => { active = false; };
  }, [id, token]);

  const visibleOrder = order?.id === id ? order : findSavedOrder(id);
  const paymentPending = visibleOrder?.paymentStatus === 'pending_verification';
  const paymentCaptured = visibleOrder?.paymentStatus === 'captured';
  const paymentRejected = visibleOrder?.paymentStatus === 'failed' && Boolean(visibleOrder?.upiReference);

  return (
    <Container className="py-5 order-confirmation">
      <section className="confirmation-card text-center">
        <FiCheckCircle className="confirmation-icon" />
        <span className="eyebrow d-block mt-3">{paymentCaptured ? 'PAYMENT CONFIRMED' : paymentPending ? 'PAYMENT VERIFICATION PENDING' : paymentRejected ? 'PAYMENT NOT VERIFIED' : 'ORDER PLACED'}</span>
        <h1 className="fw-bold mt-2">{paymentCaptured ? 'Your payment is verified' : paymentPending ? 'Your UPI payment is awaiting verification' : paymentRejected ? 'Your UPI payment could not be verified' : 'Your order has been placed'}</h1>
        {loading ? <p role="status">Loading order details…</p> : visibleOrder ? <>
          <p className="text-muted">Order reference <strong>{visibleOrder.orderNumber || visibleOrder.id}</strong>. Payment method: {visibleOrder.paymentMethod}.</p>
          <div className="confirmation-details text-start">
            <h2 className="h6 fw-bold">Delivery address</h2>
            <p className="mb-3">{visibleOrder.customer.fullName}<br />{visibleOrder.customer.address}<br />{visibleOrder.customer.city}, {visibleOrder.customer.state} {visibleOrder.customer.postalCode}<br />{visibleOrder.customer.phone}</p>
            <p><strong>Order status:</strong> {visibleOrder.orderStatus || 'Pending'}</p>
            {visibleOrder.expectedDeliveryAt && <p><strong>Estimated delivery:</strong> {new Date(visibleOrder.expectedDeliveryAt).toLocaleDateString('en-IN')}</p>}
            {visibleOrder.items?.length > 0 && <div className="mb-3"><h2 className="h6 fw-bold">Items</h2>{visibleOrder.items.map((item) => <div className="d-flex justify-content-between gap-3" key={item.id}><span>{item.productName} · {item.sizeSystem || item.size?.system} {item.sizeValue || item.size?.value} · {item.colorName || item.color?.name} × {item.quantity}</span><span>₹{Number(item.lineTotal ?? item.price ?? 0).toLocaleString('en-IN')}</span></div>)}</div>}
            <div className="d-flex justify-content-between fw-bold"><span>Order total</span><span>₹{Number(visibleOrder.total || 0).toLocaleString('en-IN')}</span></div>
            {visibleOrder.paymentMethod === 'Cash on Delivery' && <p className="small text-muted mt-2 mb-0">Amount to collect: ₹{Number(visibleOrder.total || 0).toLocaleString('en-IN')}. Payment remains pending until collected.</p>}
          </div>
          {paymentCaptured
            ? <p className="small text-muted mt-3">Payment verified. Keep your order reference for support.</p>
            : paymentPending
              ? <p className="small text-muted mt-3">Payment reference: <strong>{visibleOrder.upiReference}</strong>. Your payment is not confirmed until TIKE FOOTWEAR verifies it.</p>
              : paymentRejected
                ? <p className="small text-muted mt-3">Please check your <Link to="/notifications">payment notifications</Link> for details or contact TIKE FOOTWEAR.</p>
              : <p className="small text-muted mt-3">Order and payment status are available in your account and notifications.</p>}
        </> : <p className="text-muted">{error || 'We could not find this order in your account.'}</p>}
        <div className="d-flex justify-content-center flex-wrap gap-2 mt-3"><Link to="/notifications" className="btn btn-outline-dark">Notifications</Link><Link to="/shop" className="btn btn-brand">Continue shopping</Link></div>
      </section>
    </Container>
  );
}
