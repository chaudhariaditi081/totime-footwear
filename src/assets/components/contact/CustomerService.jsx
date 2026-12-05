import { Link } from 'react-router-dom';
import {
  FiTruck, FiPackage, FiRefreshCw, FiXCircle, FiLock, FiHelpCircle, FiChevronRight,
} from 'react-icons/fi';

const links = [
  { icon: <FiTruck />, label: 'Track Your Order', slug: 'tracking' },
  { icon: <FiPackage />, label: 'Shipping Information', slug: 'shipping' },
  { icon: <FiRefreshCw />, label: 'Size Exchange & Returns', slug: 'returns' },
  { icon: <FiXCircle />, label: 'Cancellation Policy', slug: 'cancellation' },
  { icon: <FiPackage />, label: 'Refund Information', slug: 'refunds' },
  { icon: <FiLock />, label: 'Privacy Policy', slug: 'privacy' },
  { icon: <FiHelpCircle />, label: 'FAQs', slug: 'faqs' },
];

export default function CustomerService() {
  return (
    <div className="customer-service-panel">
      <div className="eyebrow">HERE FOR YOU</div>
      <h5 className="fw-bold mb-1">Customer Service</h5>
      <p className="service-intro">Quick answers for a smooth shopping experience.</p>
      <ul className="list-unstyled service-list">
        {links.map((l) => (
          <li key={l.slug}>
            <Link to={`/policy/${l.slug}`}>
              <span className="service-link-label"><i>{l.icon}</i><span>{l.label}</span></span>
              <FiChevronRight />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
