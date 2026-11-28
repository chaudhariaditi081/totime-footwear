import { FiMapPin, FiArrowRight } from 'react-icons/fi';

export default function StoreLocation() {
  const query = encodeURIComponent('Wada, Maharashtra');

  return (
    <div>
      <h5 className="fw-bold d-flex align-items-center gap-2">
        <FiMapPin className="text-brand" /> Our Store Location
      </h5>
      <p className="text-muted mb-3">
        123 Fashion Street,<br />Wada, Maharashtra – 421303
      </p>
      <iframe
        title="Store map"
        className="map-frame"
        loading="lazy"
        src={`https://maps.google.com/maps?q=${query}&output=embed`}
      />
      <a
        className="btn btn-outline-dark btn-sm mt-3"
        href={`https://www.google.com/maps/search/?api=1&query=${query}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        Get Directions <FiArrowRight />
      </a>
    </div>
  );
}