import { Navbar, Container, Nav } from 'react-bootstrap';
import { NavLink, Link } from 'react-router-dom';
import { FiSearch, FiUser, FiShoppingCart, FiHeart, FiX, FiBell } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useCart } from '../../context/cartStore';
import { useAuth } from '../../context/authContextValue.js';
import { useStoreSettings } from '../../context/storeSettings.js';

export default function Header() {
  const { count, wishlist } = useCart();
  const { user } = useAuth();
  const { settings } = useStoreSettings();
  const navigate = useNavigate();
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');

  const submitSearch = (event) => {
    event.preventDefault();
    navigate(`/shop?search=${encodeURIComponent(query.trim())}`);
    setSearchOpen(false);
  };

  return (
    <>
    <Navbar expand="lg" className="site-header bg-white border-bottom" sticky="top">
      <Container>
        <Navbar.Brand as={Link} to="/" className="logo">
          {settings.businessLogoUrl ? <img src={settings.businessLogoUrl} alt={`${settings.storeName} logo`} className="store-logo-image" /> : <span className="logo-mark"><span>TF</span></span>}
          <span className="logo-copy"><strong>{settings.storeName}</strong>{!settings.businessLogoUrl && <small>FOOTWEAR</small>}</span>
        </Navbar.Brand>

        <Navbar.Collapse id="main-nav">
          <Nav className="mx-auto gap-lg-3">
            <Nav.Link as={NavLink} to="/" end>Home</Nav.Link>
            <Nav.Link as={NavLink} to="/shop">Shop</Nav.Link>
            <Nav.Link as={NavLink} to="/about">About</Nav.Link>
            <Nav.Link as={NavLink} to="/contact">Contact</Nav.Link>
            {user?.role === 'ADMIN' && <Nav.Link as={NavLink} to="/admin">Admin</Nav.Link>}
          </Nav>
        </Navbar.Collapse>
        <div className="header-icons">
          <button className="nav-action" aria-label={searchOpen ? 'Close search' : 'Search'} title="Search" onClick={() => setSearchOpen((open) => !open)}>{searchOpen ? <FiX /> : <FiSearch />}</button>
          <Link to="/login" className="nav-action" aria-label="Sign in or create account" title="Account"><FiUser /></Link>
          {user?.role === 'CUSTOMER' && <Link to="/notifications" className="nav-action" aria-label="Order and payment notifications" title="Notifications"><FiBell /></Link>}
          <Link to="/wishlist" className="nav-action position-relative" aria-label="Wishlist" title="Wishlist">
            <FiHeart />
            {wishlist.length > 0 && <span className="cart-badge">{wishlist.length}</span>}
          </Link>
          <Link to="/cart" className="nav-action position-relative cart-action" aria-label={`${count} items in cart`} title="Shopping bag">
            <FiShoppingCart />
            <span className="cart-action-label">Bag</span>
            {count > 0 && <span className="cart-badge">{count}</span>}
          </Link>
          <Navbar.Toggle aria-controls="main-nav" aria-label="Toggle navigation" />
        </div>
        {searchOpen && (
          <form className="header-search" role="search" onSubmit={submitSearch}>
            <FiSearch aria-hidden="true" />
            <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search shoes, sandals, heels…" aria-label="Search products" />
            <button type="submit">Search</button>
          </form>
        )}
      </Container>
    </Navbar>
    </>
  );
}
