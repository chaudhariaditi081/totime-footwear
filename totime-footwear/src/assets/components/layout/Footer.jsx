import { Container } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { FaInstagram, FaFacebookF, FaYoutube } from 'react-icons/fa';
import { FiArrowUpRight, FiMapPin, FiPhone, FiMail } from 'react-icons/fi';

export default function Footer() {
  return (
    <footer className="site-footer">
      <Container>
        <div className="footer-main">
          <div className="footer-brand">
            <Link to="/" className="logo text-white text-decoration-none"><span className="logo-mark light"><span>TT</span></span><span className="logo-copy"><strong>TO TIME</strong><small>FOOTWEAR</small></span></Link>
            <p>Comfort for every day. Confidence in every step.</p>
            <div className="footer-socials">
              <a href="https://instagram.com" aria-label="Instagram" className="social"><FaInstagram /></a>
              <a href="https://facebook.com" aria-label="Facebook" className="social"><FaFacebookF /></a>
              <a href="https://youtube.com" aria-label="YouTube" className="social"><FaYoutube /></a>
            </div>
          </div>
          <div className="footer-column"><h3>Explore</h3><Link to="/shop">Shop all <FiArrowUpRight /></Link><Link to="/shop?for=men">Men <FiArrowUpRight /></Link><Link to="/shop?for=women">Women <FiArrowUpRight /></Link><Link to="/shop?for=kids">Kids <FiArrowUpRight /></Link></div>
          <div className="footer-column"><h3>Customer care</h3><Link to="/login">Sign in / register</Link><Link to="/policy/shipping">Shipping information</Link><Link to="/policy/returns">Returns & exchanges</Link><Link to="/policy/faqs">FAQs</Link><Link to="/contact">Contact us</Link></div>
          <div className="footer-column footer-contact"><h3>We’re here to help</h3><a href="tel:+919876543210"><FiPhone /> +91 98765 43210</a><a href="mailto:hello@totime.in"><FiMail /> hello@totime.in</a><span><FiMapPin /> Wada, Maharashtra</span><small>Monday – Saturday · 9 AM – 9 PM</small></div>
        </div>
        <div className="footer-bottom"><span>TO TIME Footwear · All rights reserved.</span><span>Made for your every day.</span></div>
      </Container>
    </footer>
  );
}
