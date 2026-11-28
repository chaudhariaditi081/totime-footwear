import { Link } from 'react-router-dom';
import { FiHeart } from 'react-icons/fi';
import { useCart } from '../../context/cartStore';
import ProductImage from './ProductImage';

export default function ProductCard({ product }) {
  const { toggleWishlist, isFavorite } = useCart();
  const favorite = isFavorite(product.id);

  return (
    <div className="product-card">
        <div className="product-img">
          <button type="button" className={`wish ${favorite ? 'is-favorite' : ''}`} aria-label={favorite ? 'Remove from wishlist' : 'Add to wishlist'} aria-pressed={favorite} onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleWishlist(product); }}>
            <FiHeart fill={favorite ? 'currentColor' : 'none'} />
          </button>
          <Link to={`/product/${product.id}`} className="product-photo-link"><ProductImage src={product.image} alt={product.name} /></Link>
        </div>
      <Link to={`/product/${product.id}`} className="text-decoration-none text-dark product-copy">
        <h6 className="mt-2 mb-1">{product.name}</h6>
        <div className="small fw-semibold">₹{product.price.toLocaleString('en-IN')}</div>
      </Link>
        <div className="d-flex gap-1 mt-1 product-swatches">
          {product.colours.map((c) => (
            <span key={c} className="dot" style={{ background: c }} aria-label={`Available colour ${c}`} title={`Available colour ${c}`} />
          ))}
        </div>
    </div>
  );
}
