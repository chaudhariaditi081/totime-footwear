import { FiMail, FiPhone, FiUser } from 'react-icons/fi';
import { useStoreSettings } from '../../context/storeSettings.js';

export default function ContactInfo() {
  const { settings } = useStoreSettings();
  return (
    <div>
      <div className="small fw-semibold text-brand text-uppercase">Get in touch</div>
      <h2 className="fw-bold">We're Here to Help</h2>
      <p>Contact {settings.storeName} for business and customer support enquiries.</p>
      <ul className="list-unstyled contact-list">
        {settings.contactPerson && <li><FiUser /> {settings.contactPerson}</li>}
        {settings.contactPhone && <li><FiPhone /> <a href={`tel:${settings.contactPhone}`}>{settings.contactPhone}</a></li>}
        {settings.supportEmail && <li><FiMail /> <a href={`mailto:${settings.supportEmail}`}>{settings.supportEmail}</a></li>}
        {settings.whatsappPhone && <li><a href={`https://wa.me/${settings.whatsappPhone.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer">WhatsApp {settings.whatsappPhone}</a></li>}
      </ul>
    </div>
  );
}
