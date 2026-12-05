import { Navigate, Routes, Route } from 'react-router-dom';
import Layout from './assets/components/layout/Layout';
import Home from './assets/pages/Home';
import Shop from './assets/pages/Shop';
import ProductDetail from './assets/pages/ProductDetail';
import About from './assets/pages/About';
import Contact from './assets/pages/Contact';
import Policy from './assets/pages/Policy';
import Cart from './assets/pages/Cart';
import Checkout from './assets/pages/Checkout';
import OrderConfirmation from './assets/pages/OrderConfirmation';
import NotFound from './assets/pages/NotFound';
import Wishlist from './assets/pages/Wishlist';
import Profile from './assets/pages/Profile';
import Auth from './assets/pages/Auth';
import { AdminDashboard } from './assets/pages/Admin';
import Notifications from './assets/pages/Notifications';
import { useAuth } from './assets/context/authContextValue';

function AdminRoute() {
  const { user, loading } = useAuth();
  if (loading) return <main className="page-shell" aria-live="polite">Checking your session…</main>;
  if (!user) return <Navigate to="/login" replace state={{ from: '/admin' }} />;
  if (user.role !== 'ADMIN') return <Navigate to="/" replace />;
  return <AdminDashboard />;
}


export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/shop" element={<Shop />} />
        <Route path="/product/:id" element={<ProductDetail />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/policy/:slug" element={<Policy />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/order-confirmation/:id" element={<OrderConfirmation />} />
        <Route path="/wishlist" element={<Wishlist />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/login" element={<Auth />} />
        <Route path="/admin" element={<AdminRoute />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
