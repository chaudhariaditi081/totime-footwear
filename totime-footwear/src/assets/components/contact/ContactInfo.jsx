import { FiPhone, FiMail, FiClock } from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';

export default function ContactInfo() {
  return (
    <div>
      <div className="small fw-semibold text-brand text-uppercase">Get in touch</div>
      <h2 className="fw-bold">We're Here to Help</h2>
      <p>Have a question? Reach out to us anytime.</p>

      <ul className="list-unstyled contact-list">
        <li><FiPhone /> <a href="tel:+919876543210">+91 98765 43210</a></li>
        <li><FaWhatsapp /> <a href="https://wa.me/919876543210" target="_blank" rel="noopener noreferrer">Chat on WhatsApp</a></li>
        <li><FiMail /> <a href="mailto:hello@totime.in">hello@totime.in</a></li>
        <li><FiClock /> Mon – Sat : 9 AM – 9 PM</li>
      </ul>
    </div>
  );
}