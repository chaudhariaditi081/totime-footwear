import { FiShoppingCart } from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';

const WHATSAPP_NUMBER = '919876543210'; // change to the real number

export default function ProductActions({ product, size, colourName, onAddToCart, onBuyNow }) {
  const message = encodeURIComponent(
    `Hi TO TIME, I am interested in ${product.name}` +
    `${colourName ? ` (${colourName})` : ''}${size ? `, UK size ${size}` : ''}. Is it available?`
  );

  return (
    <div className="d-grid gap-2 mt-3">
      <button type="button" className="btn btn-brand py-2" onClick={() => onAddToCart()}>
        Add to Cart <FiShoppingCart />
      </button>
      <button type="button" className="btn btn-buy-now py-2" onClick={() => onBuyNow()}>Buy Now</button>
      <a
        className="btn btn-outline-dark py-2"
        href={`https://wa.me/${WHATSAPP_NUMBER}?text=${message}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        <FaWhatsapp /> Enquire on WhatsApp
      </a>
    </div>
  );
}
