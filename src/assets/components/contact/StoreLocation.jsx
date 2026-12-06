import { FiMapPin, FiArrowRight } from 'react-icons/fi';
import { useStoreSettings } from '../../context/storeSettings.js';

export default function StoreLocation() {
  const { settings } = useStoreSettings();
  const address = settings.businessAddress?.trim();
  if (!address) return null;
  // Search using the full street address so Maps resolves the shop location,
  // rather than searching only for the store name.
  const mapQuery = encodeURIComponent(address);
  return (
    <div>
      <h5 className="fw-bold d-flex align-items-center gap-2"><FiMapPin className="text-brand" /> Shop Address</h5>
      <address className="text-muted mb-3" style={{ fontStyle: 'normal' }}>{settings.storeName}<br />{address}</address>
      <iframe title={`${settings.storeName} shop location map`} className="map-frame" loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={`https://maps.google.com/maps?q=${mapQuery}&output=embed`} />
      <a className="btn btn-outline-dark btn-sm mt-3" href={`https://www.google.com/maps/dir/?api=1&destination=${mapQuery}`} target="_blank" rel="noopener noreferrer">Get Directions <FiArrowRight /></a>
    </div>
  );
}
