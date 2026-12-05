import { useState } from 'react';
import { Container, Row, Col, Form } from 'react-bootstrap';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { FiUser, FiPackage, FiHeart, FiShoppingBag } from 'react-icons/fi';
import { useCart } from '../context/cartStore';
import { useAuth } from '../context/authContextValue.js';

export default function Profile() {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();
  if (!loading && !user) return <Navigate to="/login" replace />;
  if (loading || !user) return <Container className="py-5 account-page" aria-live="polite">Loading your account…</Container>;
  return <AuthenticatedProfile user={user} onLogout={() => { logout(); navigate('/login', { replace: true }); }} />;
}

function AuthenticatedProfile({ user, onLogout }) {
  const [profile, setProfile] = useState({ name: user.name || '', email: user.email || '', phone: user.phone || '' });
  const [saved, setSaved] = useState(false);
  const { count, total, wishlist } = useCart();
  const update = (event) => { setSaved(false); setProfile((current) => ({ ...current, [event.target.name]: event.target.value })); };
  const save = (event) => { event.preventDefault(); localStorage.setItem('totime-profile', JSON.stringify(profile)); setSaved(true); };

  return (
    <Container className="py-5 account-page">
      <div className="profile-heading page-heading mb-4"><div><span className="eyebrow">YOUR ACCOUNT</span><h1>Welcome to TIKE FOOTWEAR</h1><p>Save your details for a smoother next visit.</p></div><button className="btn btn-outline-dark btn-sm" type="button" onClick={onLogout}>Sign out</button></div>
      <Row className="g-4">
        <Col lg={7}><section className="account-panel"><h2><FiUser /> Personal details</h2>
          <Form onSubmit={save}>
            <Form.Group className="mb-3"><Form.Label>Full name</Form.Label><Form.Control name="name" value={profile.name} onChange={update} placeholder="Your name" /></Form.Group>
            <Form.Group className="mb-3"><Form.Label>Email address</Form.Label><Form.Control type="email" name="email" value={profile.email} onChange={update} placeholder="you@example.com" /></Form.Group>
            <Form.Group className="mb-3"><Form.Label>Phone number</Form.Label><Form.Control type="tel" name="phone" value={profile.phone} onChange={update} placeholder="+91" /></Form.Group>
            <button className="btn btn-brand px-4" type="submit">Save details</button>{saved && <span className="save-message" role="status">Details saved on this device.</span>}
          </Form>
        </section></Col>
        <Col lg={5}><section className="account-panel account-summary"><h2><FiPackage /> Your shopping</h2>
          <Link to="/cart"><FiShoppingBag /><span><strong>{count} item{count === 1 ? '' : 's'} in your bag</strong><small>Cart total: ₹{total.toLocaleString('en-IN')}</small></span></Link>
          <Link to="/wishlist"><FiHeart /><span><strong>{wishlist.length} saved favourite{wishlist.length === 1 ? '' : 's'}</strong><small>See the pairs you saved</small></span></Link>
          <p className="account-note">Your details and saved items stay in this browser.</p>
        </section></Col>
      </Row>
    </Container>
  );
}
