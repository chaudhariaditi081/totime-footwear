import { useEffect, useState } from 'react';
import { Container } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { FaInstagram, FaFacebookF, FaYoutube, FaTiktok } from 'react-icons/fa';
import { FiArrowUpRight, FiMail, FiPhone } from 'react-icons/fi';
import { getCategories } from '../../services/catalogue.js';
import { useStoreSettings } from '../../context/storeSettings.js';

const socialIcons = { instagram: <FaInstagram />, facebook: <FaFacebookF />, youtube: <FaYoutube />, tiktok: <FaTiktok /> };

export default function Footer() {
  const [categories, setCategories] = useState([]);
  const { settings } = useStoreSettings();
  useEffect(() => {
    let active = true;
    getCategories().then((result) => { if (active) setCategories(result); }).catch(() => {});
    return () => { active = false; };
  }, []);

  const socialLinks = Object.entries(socialIcons).filter(([network]) => settings.socialLinks?.[network]);
  return (
    <footer className="site-footer">
      <Container>
        <div className="footer-main">
          <div className="footer-brand">
            <Link to="/" className="logo text-white text-decoration-none">
              {settings.businessLogoUrl ? <img src={settings.businessLogoUrl} alt={`${settings.storeName} logo`} className="store-logo-image" /> : <span className="logo-mark light"><span>TF</span></span>}
              <span className="logo-copy"><strong>{settings.storeName}</strong>{!settings.businessLogoUrl && <small>FOOTWEAR</small>}</span>
            </Link>
            <p>{settings.footerInformation || settings.storeDescription}</p>
            {socialLinks.length > 0 && <div className="footer-socials">{socialLinks.map(([network, icon]) => <a key={network} href={settings.socialLinks[network]} aria-label={network} className="social" target="_blank" rel="noopener noreferrer">{icon}</a>)}</div>}
          </div>
          <div className="footer-column"><h3>Explore</h3><Link to="/shop">Shop all <FiArrowUpRight /></Link>{categories.map((category) => <Link key={category.id} to={`/shop?categoryId=${encodeURIComponent(category.id)}`}>{category.name} <FiArrowUpRight /></Link>)}</div>
          <div className="footer-column"><h3>Customer care</h3><Link to="/login">Sign in / register</Link><Link to="/policy/shipping">Shipping information</Link><Link to="/policy/returns">Returns & exchanges</Link><Link to="/policy/cancellation">Cancellation policy</Link><Link to="/policy/refunds">Refund information</Link><Link to="/policy/terms">Terms and Conditions</Link><Link to="/policy/faqs">FAQs</Link><Link to="/policy/privacy">Privacy Policy</Link><Link to="/contact">Contact us</Link></div>
          <div className="footer-column footer-contact">
            <h3>{settings.storeName}</h3>
            {settings.contactPerson && <span>{settings.contactPerson}</span>}
            {settings.contactPhone && <a href={`tel:${settings.contactPhone}`}><FiPhone /> {settings.contactPhone}</a>}
            {settings.whatsappPhone && <a href={`https://wa.me/${settings.whatsappPhone.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer">WhatsApp {settings.whatsappPhone}</a>}
            {settings.supportEmail && <a href={`mailto:${settings.supportEmail}`}><FiMail /> {settings.supportEmail}</a>}
            {settings.businessAddress && <span>{settings.businessAddress}</span>}
          </div>
        </div>
        <div className="footer-bottom"><span>{settings.storeName} · All rights reserved.</span><span>{settings.footerInformation || settings.storeDescription}</span></div>
      </Container>
    </footer>
  );
}
