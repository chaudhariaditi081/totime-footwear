import { useEffect, useState } from 'react';
import { Container } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/authContextValue.js';
import { apiRequest } from '../services/api.js';

export default function Notifications() {
  const { token, user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!token || user?.role !== 'CUSTOMER') return undefined;
    let active = true;
    apiRequest('/notifications', { token })
      .then((result) => { if (active) { setNotifications(result.notifications || []); setError(''); } })
      .catch((requestError) => { if (active) setError(requestError.message || 'Could not load notifications.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token, user?.role, refreshKey]);

  const markRead = async (notification) => {
    if (notification.isRead) return;
    try {
      await apiRequest(`/notifications/${notification.id}/read`, { method: 'PUT', token });
      setNotifications((current) => current.map((item) => item.id === notification.id ? { ...item, isRead: true } : item));
    } catch (requestError) {
      setError(requestError.message || 'Could not update notification.');
    }
  };

  if (!token || user?.role !== 'CUSTOMER') return <Container className="py-5 text-center"><h1 className="h3">Customer sign-in required</h1><Link to="/login" className="btn btn-brand mt-2">Sign in</Link></Container>;

  return <Container className="account-page py-4 py-lg-5">
    <div className="d-flex justify-content-between align-items-center mb-4"><div><span className="eyebrow">YOUR ACCOUNT</span><h1 className="h2 fw-bold mb-0">Notifications</h1></div><button type="button" className="btn btn-outline-dark" onClick={() => { setLoading(true); setRefreshKey((key) => key + 1); }} disabled={loading}>Refresh</button></div>
    {error && <div className="alert alert-danger" role="alert">{error}</div>}
    {loading ? <p role="status">Loading notifications…</p> : notifications.length ? <div className="d-grid gap-3">{notifications.map((notification) => <article className={`account-panel ${notification.isRead ? '' : 'border-dark'}`} key={notification.id}>
      <div className="d-flex flex-wrap justify-content-between gap-2"><div><h2 className="h6 fw-bold mb-1">{notification.title}</h2><p className="mb-2">{notification.message}</p>{notification.orderId && <Link to={`/order-confirmation/${notification.orderId}`}>View order</Link>}</div><div className="text-end"><time className="small text-muted d-block">{new Date(notification.createdAt).toLocaleString('en-IN')}</time>{!notification.isRead && <button type="button" className="btn btn-sm btn-outline-dark mt-2" onClick={() => markRead(notification)}>Mark read</button>}</div></div>
    </article>)}</div> : <p className="text-muted">You have no order or payment notifications.</p>}
  </Container>;
}
