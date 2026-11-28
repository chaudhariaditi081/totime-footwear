import { useEffect, useState } from 'react';
import { Container, Table } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';

export function AdminDashboard() {
  const navigate = useNavigate();
  const authenticated = sessionStorage.getItem('totime-auth-role') === 'admin';
  const [customers, setCustomers] = useState(() => {
    try {
      const accounts = JSON.parse(localStorage.getItem('totime-auth-accounts') || '[]');
      const legacy = JSON.parse(localStorage.getItem('totime-auth-account') || 'null');
      return accounts.length ? accounts : legacy ? [legacy] : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    if (!authenticated) navigate('/login', { replace: true });
  }, [authenticated, navigate]);
  useEffect(() => {
    const refreshCustomers = () => {
      try {
        const accounts = JSON.parse(localStorage.getItem('totime-auth-accounts') || '[]');
        const legacy = JSON.parse(localStorage.getItem('totime-auth-account') || 'null');
        setCustomers(accounts.length ? accounts : legacy ? [legacy] : []);
      } catch {
        setCustomers([]);
      }
    };
    window.addEventListener('storage', refreshCustomers);
    return () => window.removeEventListener('storage', refreshCustomers);
  }, []);
  if (!authenticated) return null;
  return (
    <Container className="py-5 account-page">
      <div className="page-heading">
        <div><span className="eyebrow">TO TIME FOOTWEAR</span><h1>Admin dashboard</h1><p>{customers.length} customer account{customers.length === 1 ? '' : 's'} on this device.</p></div>
        <button className="btn btn-outline-dark btn-sm" type="button" onClick={() => { sessionStorage.removeItem('totime-admin-session'); sessionStorage.removeItem('totime-auth-session'); sessionStorage.removeItem('totime-auth-role'); navigate('/login'); }}>Sign out</button>
      </div>
      <section className="account-panel mt-4">
        <h2>Customer accounts</h2>
        {customers.length ? (
          <Table responsive hover className="align-middle mb-0">
            <thead><tr><th>Name</th><th>Email</th><th>Phone</th></tr></thead>
            <tbody>{customers.map((customer) => <tr key={customer.email}><td>{customer.name || '—'}</td><td>{customer.email}</td><td>{customer.phone || '—'}</td></tr>)}</tbody>
          </Table>
        ) : <p className="mb-0">No customer accounts yet. Create a customer account in this browser to see it here.</p>}
      </section>
      <p className="auth-note mt-3">Demo data is saved in this browser only. A production admin panel needs server side authentication and shared customer storage.</p>
    </Container>
  );
}
