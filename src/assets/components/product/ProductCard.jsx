import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiHeart, FiShoppingCart } from 'react-icons/fi';
import { useCart } from '../../context/cartStore';
import { useAuth } from '../../context/authContextValue.js';
import ProductImage from './ProductImage';
import { getColorImage } from '../../services/catalogue.js';

export default function ProductCard({ product, sizeSystem = 'UK', selectedSize = '' }) {
  const { toggleWishlist, isFavorite, addToCart, pending } = useCart();
  const { user } = useAuth();
  const [feedback, setFeedback] = useState('');
  const favorite = isFavorite(product.id);
  const sizesInSystem = product.sizes?.filter((size) => size.system === sizeSystem) || [];
  const quickSize = sizesInSystem.find((size) => String(size.value) === String(selectedSize)) || sizesInSystem[0];
  const quickColor = product.colorOptions?.find((color) => (color.hex || color.name) === product.imageColor) || product.colorOptions?.[0];
  const productImage = getColorImage(product, quickColor) || product.image;

  const quickAdd = async () => {
    if (!user || user.role !== 'CUSTOMER') {
      setFeedback('Sign in to add this item.');
      return;
    }
    setFeedback('');
    try {
      await addToCart(product, quickSize, quickColor, 1);
      setFeedback('Added to cart.');
    } catch (error) {
      setFeedback(error.status === 401 ? 'Your session expired. Sign in again to update your cart.' : error.message);
    }
  };

  return (
    <article className="product-card">
      <div className="product-img">
        <button type="button" className={`wish ${favorite ? 'is-favorite' : ''}`} aria-label={favorite ? 'Remove from wishlist' : 'Add to wishlist'} aria-pressed={favorite} onClick={(event) => { event.preventDefault(); event.stopPropagation(); toggleWishlist(product); }}>
          <FiHeart fill={favorite ? 'currentColor' : 'none'} aria-hidden="true" />
        </button>
        <Link to={`/product/${product.id}`} className="product-photo-link" aria-label={`View ${product.name}`}>
          <ProductImage src={productImage} alt={product.name} />
        </Link>
      </div>
      <Link to={`/product/${product.id}`} className="text-decoration-none text-dark product-copy">
        <h2 className="mt-2 mb-1">{product.name}</h2>
        <div className="product-price">{'\u20b9'}{product.price.toLocaleString('en-IN')}</div>
      </Link>
      {product.description && <p className="product-description">{product.description}</p>}
      <div className="product-sizes">{sizesInSystem.length ? `Sizes: ${sizesInSystem.map((size) => size.value).join(', ')}` : 'Sizes unavailable'}</div>
      {Number.isFinite(product.availableStock) && <div className={`product-stock ${product.availableStock > 0 ? 'in-stock' : 'out-of-stock'}`}>{product.availableStock > 0 ? 'In stock' : 'Out of stock'}</div>}
      <button type="button" className="btn btn-outline-dark btn-sm w-100 mt-2 product-add-button" disabled={pending || !quickSize?.id || !quickColor?.id || product.availableStock <= 0} onClick={quickAdd} aria-label={`Add ${product.name} to cart`}>
        <FiShoppingCart aria-hidden="true" /> <span>Add to Cart</span>
      </button>
      {feedback && <div className="small mt-2" role={feedback.startsWith('Added') ? 'status' : 'alert'}>{feedback}{feedback.toLowerCase().includes('sign in') && <> <Link to="/login">Sign in</Link></>}</div>}
    </article>
  );
}
