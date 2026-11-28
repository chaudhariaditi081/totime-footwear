import { useState } from 'react';
import { Container, Form } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import { FiLock, FiArrowRight, FiEye, FiEyeOff } from 'react-icons/fi';

const hashPassword = async (password, salt) => {
  if (!globalThis.crypto?.subtle) throw new Error('Secure sign in requires a modern browser on localhost or HTTPS.');
  const bytes = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
};

export default function Auth() {
  const [mode, setMode] = useState('login');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();

  const submit = async (event) => {
    event.preventDefault();
    setMessage('');
    setError('');
    const form = new FormData(event.currentTarget);
    const name = String(form.get('name') || '').trim();
    const email = String(form.get('email') || '').trim().toLowerCase();
    const phone = String(form.get('phone') || '').trim();
    const password = String(form.get('password') || '');

    try {
      const savedAccounts = JSON.parse(localStorage.getItem('totime-auth-accounts') || '[]');
      const legacyAccount = JSON.parse(localStorage.getItem('totime-auth-account') || 'null');
      if (!savedAccounts.length && legacyAccount) savedAccounts.push(legacyAccount);
      if (mode === 'register') {
        if (savedAccounts.some((account) => account.email === email)) { setError('An account with this email already exists on this device.'); return; }
        const salt = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');
        const passwordHash = await hashPassword(password, salt);
        const account = { name, email, phone, salt, passwordHash };
        localStorage.setItem('totime-auth-accounts', JSON.stringify([...savedAccounts, account]));
        localStorage.removeItem('totime-auth-account');
        localStorage.setItem('totime-profile', JSON.stringify({ name, email, phone }));
        sessionStorage.setItem('totime-auth-session', email);
        sessionStorage.setItem('totime-auth-role', 'customer');
        setMessage('Your account is ready.');
        navigate('/profile');
        return;
      }

      const adminEmail = (import.meta.env.VITE_ADMIN_EMAIL || '').trim().toLowerCase();
      const adminPassword = import.meta.env.VITE_ADMIN_PASSWORD || '';
      if (adminEmail && email === adminEmail) {
        if (!adminPassword) {
          setError('Admin sign in is not configured.');
          return;
        }
        if (password !== adminPassword) {
          setError('Email or password is incorrect.');
          return;
        }
        sessionStorage.setItem('totime-auth-session', email);
        sessionStorage.setItem('totime-auth-role', 'admin');
        sessionStorage.removeItem('totime-admin-session');
        navigate('/admin');
        return;
      }

      const savedAccount = savedAccounts.find((account) => account.email === email);
      if (!savedAccount || savedAccount.passwordHash !== await hashPassword(password, savedAccount.salt)) {
        setError('Email or password is incorrect. If you are new here, create an account.');
        return;
      }
      sessionStorage.setItem('totime-auth-session', email);
      sessionStorage.setItem('totime-auth-role', 'customer');
      localStorage.setItem('totime-auth-accounts', JSON.stringify(savedAccounts));
      localStorage.removeItem('totime-auth-account');
      localStorage.setItem('totime-profile', JSON.stringify({ name: savedAccount.name, email: savedAccount.email, phone: savedAccount.phone }));
      setMessage('You’re signed in.');
      navigate('/profile');
    } catch (error) {
      setError(error.message || 'Unable to sign in. Please try again.');
    }
  };

  return (
    <Container className="auth-page py-5">
      <section className="auth-card">
        <span className="eyebrow">TO TIME FOOTWEAR</span>
        <h1>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
        <p className="auth-subtitle">{mode === 'login' ? 'Sign in to see your saved details and favourites.' : 'Join us for a smoother way to shop your everyday pairs.'}</p>
        <div className="auth-tabs" role="tablist" aria-label="Account access">
          <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setError(''); }}>Sign in</button>
          <button type="button" className={mode === 'register' ? 'active' : ''} onClick={() => { setMode('register'); setError(''); }}>Create account</button>
        </div>
        <Form onSubmit={submit}>
          {mode === 'register' && <Form.Group className="mb-3"><Form.Label>Full name</Form.Label><Form.Control required name="name" autoComplete="name" placeholder="Your name" /></Form.Group>}
          <Form.Group className="mb-3"><Form.Label>Email address</Form.Label><Form.Control required type="email" name="email" autoComplete="email" placeholder="you@example.com" /></Form.Group>
          {mode === 'register' && <Form.Group className="mb-3"><Form.Label>Phone number <span className="text-muted">(optional)</span></Form.Label><Form.Control type="tel" name="phone" autoComplete="tel" placeholder="+91" /></Form.Group>}
          <Form.Group className="mb-3">
            <Form.Label>Password</Form.Label>
            <div className="auth-password-wrap">
              <Form.Control required minLength={8} type={showPassword ? 'text' : 'password'} name="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder="At least 8 characters" />
              <button className="auth-password-toggle" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}>
                {showPassword ? <FiEye aria-hidden="true" /> : <FiEyeOff aria-hidden="true" />}
              </button>
            </div>
          </Form.Group>
          {error && <div className="auth-error" role="alert">{error}</div>}
          {message && <div className="auth-success" role="status">{message}</div>}
          <button className="btn btn-brand auth-submit" type="submit"><FiLock /> {mode === 'login' ? 'Sign in' : 'Create account'} <FiArrowRight /></button>
        </Form>
        <p className="auth-note">Demo account is stored on this device only. Connect a secure server for production authentication.</p>
        <Link className="auth-back-link" to="/shop">Continue shopping</Link>
      </section>
    </Container>
  );
}
