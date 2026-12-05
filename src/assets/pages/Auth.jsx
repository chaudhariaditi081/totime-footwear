import { useState } from 'react';
import { Container, Form } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import { FiLock, FiArrowRight, FiEye, FiEyeOff } from 'react-icons/fi';
import { useAuth } from '../context/authContextValue.js';

export default function Auth() {
  const [mode, setMode] = useState('login');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const submit = async (event) => {
    event.preventDefault();
    const submittedForm = event.currentTarget;
    setMessage('');
    setError('');
    setSubmitting(true);
    const form = new FormData(event.currentTarget);
    const name = String(form.get('name') || '').trim();
    const email = String(form.get('email') || '').trim().toLowerCase();
    const phone = String(form.get('phone') || '').trim();
    const password = String(form.get('password') || '');

    try {
      if (mode === 'register') {
        await register({ name, email, phone, password });
        setMessage('Your account has been created. Please sign in.');
        setMode('login');
        submittedForm.reset();
        return;
      }

      const signedInUser = await login(email, password);
      setMessage('You’re signed in.');
      navigate(signedInUser.role === 'ADMIN' ? '/admin' : '/profile');
    } catch (requestError) {
      const fieldErrors = requestError.details ? Object.values(requestError.details).join(' ') : '';
      setError(fieldErrors || requestError.message || 'Unable to complete your request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const changeMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setMessage('');
  };

  return (
    <Container className="auth-page py-5">
      <section className="auth-card">
        <span className="eyebrow">TIKE FOOTWEAR</span>
        <h1>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
        <p className="auth-subtitle">{mode === 'login' ? 'Sign in to see your saved details and favourites.' : 'Join us for a smoother way to shop your everyday pairs.'}</p>
        <div className="auth-tabs" role="tablist" aria-label="Account access">
          <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => changeMode('login')}>Sign in</button>
          <button type="button" className={mode === 'register' ? 'active' : ''} onClick={() => changeMode('register')}>Create account</button>
        </div>
        <Form onSubmit={submit}>
          {mode === 'register' && <Form.Group className="mb-3"><Form.Label>Full name</Form.Label><Form.Control required maxLength={160} name="name" autoComplete="name" placeholder="Your name" /></Form.Group>}
          <Form.Group className="mb-3"><Form.Label>Email address</Form.Label><Form.Control required type="email" maxLength={254} name="email" autoComplete="email" placeholder="you@example.com" /></Form.Group>
          {mode === 'register' && <Form.Group className="mb-3"><Form.Label>Phone number</Form.Label><Form.Control required maxLength={32} type="tel" name="phone" autoComplete="tel" placeholder="+91" /></Form.Group>}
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
          <button className="btn btn-brand auth-submit" type="submit" disabled={submitting}><FiLock /> {submitting ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'} <FiArrowRight /></button>
        </Form>
        <p className="auth-note">Your account is securely managed by TIKE FOOTWEAR.</p>
        <Link className="auth-back-link" to="/shop">Continue shopping</Link>
      </section>
    </Container>
  );
}
