import { FiMail, FiClock } from 'react-icons/fi';

export default function ContactInfo() {
  return (
    <div>
      <div className="small fw-semibold text-brand text-uppercase">Get in touch</div>
      <h2 className="fw-bold">We're Here to Help</h2>
      <p>Have a question? Reach out to us anytime.</p>

      <ul className="list-unstyled contact-list">
        <li><FiMail /> <a href="mailto:hello@totime.in">hello@totime.in</a></li>
        <li><FiClock /> Mon – Sat : 9 AM – 9 PM</li>
      </ul>
    </div>
  );
}
