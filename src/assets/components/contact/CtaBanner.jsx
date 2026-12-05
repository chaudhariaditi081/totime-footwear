import { Link } from 'react-router-dom';
import { FiArrowRight } from 'react-icons/fi';

export default function CtaBanner() {
  return (
    <div className="cta-banner">
      <h3 className="fw-bold">Step Closer<br />with TIKE FOOTWEAR</h3>
      <p className="small mb-3">Style. Comfort. Always.</p>
      <Link to="/shop" className="btn btn-brand px-4">
        Shop Now <FiArrowRight />
      </Link>
    </div>
  );
}
