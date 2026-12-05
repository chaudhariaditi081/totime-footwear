import { FiMapPin, FiArrowRight } from 'react-icons/fi';
import { useStoreSettings } from '../../context/storeSettings.js';

export default function StoreLocation() {
  const { settings } = useStoreSettings();
  if (!settings.businessAddress) return null;
  const mapQuery = encodeURIComponent(`${settings.storeName}, ${settings.businessAddress}`);
  return (
    <div>
      <h5 className="fw-bold d-flex align-items-center gap-2"><FiMapPin className="text-brand" /> Shop Address</h5>
      <address className="text-muted mb-3" style={{ fontStyle: 'normal' }}>{settings.storeName}<br />{settings.businessAddress}</address>
      <iframe title={`${settings.storeName} shop location map`} className="map-frame" loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={`https://maps.google.com/maps?q=${mapQuery}&output=embed`} />
      <a className="btn btn-outline-dark btn-sm mt-3" href={`https://www.google.com/maps/search/?api=1&query=${mapQuery}`} target="_blank" rel="noopener noreferrer">Get Directions <FiArrowRight /></a>
    </div>
  );
}
