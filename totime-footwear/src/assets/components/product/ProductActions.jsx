import { FiShoppingCart } from 'react-icons/fi';

export default function ProductActions({ product, size, colourName, onAddToCart, onBuyNow }) {
  return (
    <div className="d-grid gap-2 mt-3">
      <button type="button" className="btn btn-brand py-2" onClick={() => onAddToCart()}>
        Add to Cart <FiShoppingCart />
      </button>
      <button type="button" className="btn btn-buy-now py-2" onClick={() => onBuyNow()}>Buy Now</button>
    </div>
  );
}
