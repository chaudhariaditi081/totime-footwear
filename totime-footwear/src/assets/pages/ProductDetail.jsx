import { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Container, Row, Col } from 'react-bootstrap';
import { FiTruck, FiHeart, FiRefreshCw, FiMinus, FiPlus } from 'react-icons/fi';
import ImageGallery from '../components/product/ImageGallery';
import ColourSelector from '../components/product/ColourSelector';
import SizeSelector from '../components/product/SizeSelector';
import SizeGuidePanel from '../components/product/SizeGuidePanel';
import ProductActions from '../components/product/ProductActions';
import { products } from '../data/products';
import { useCart } from '../context/cartStore';

const colourNames = {
  '#222': 'Black', '#1c1a17': 'Black', '#6b4226': 'Brown', '#cf6a2b': 'Orange',
  '#c0392b': 'Red',
  '#999': 'Grey', '#888': 'Grey', '#e8c9a8': 'Beige', '#e75a9a': 'Pink',
  '#c08a55': 'Tan', '#b9a48f': 'Taupe', '#fff': 'White',
};

export default function ProductDetail() {
  const { id } = useParams();
  const product = products.find((p) => p.id === Number(id));
  const { addToCart, toggleWishlist, isFavorite } = useCart();
  const navigate = useNavigate();

  const [colour, setColour] = useState(product?.colours[0]);
  const [size, setSize] = useState(product?.sizes[0] ?? null);
  const [error, setError] = useState(false);
  const [added, setAdded] = useState(false);
  const [quantity, setQuantity] = useState(1);

  if (!product) {
    return (
      <Container className="py-5 text-center">
        <h3>Product not found</h3>
        <Link to="/shop" className="btn btn-brand mt-3">Back to Shop</Link>
      </Container>
    );
  }

  const photoAvailable = Boolean(product.image) && colour === product.imageColor;
  const images = photoAvailable ? product.images || [product.image] : [];
  const photoMessage = !product.image
    ? 'Product photo for this style is not available yet.'
    : `Photo for ${colourNames[colour] || 'this colour'} is unavailable. Choose ${colourNames[product.imageColor] || 'the pictured colour'} to view this product.`;

  const handleAdd = (buyNow = false) => {
    if (!size) { setError(true); return; }
    addToCart(product, size, colour, quantity);
    setError(false);
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
    if (buyNow === true) navigate('/cart');
  };

  return (
    <Container className="py-4">
      <nav className="small text-muted mb-3">
        <Link to="/">Home</Link> / <Link to="/shop">Shop</Link> / {product.category} / {product.name}
      </nav>

      <Row className="g-4">
        <Col lg={7}>
          <ImageGallery key={`${product.id}-${colour}`} images={images} alt={product.name} fallbackMessage={photoMessage} />
        </Col>

        <Col lg={3}>
          <div className="d-flex align-items-start justify-content-between gap-2">
            <h2 className="fw-bold">{product.name}</h2>
            <button type="button" className={`detail-favorite ${isFavorite(product.id) ? 'active' : ''}`} aria-label={isFavorite(product.id) ? 'Remove from wishlist' : 'Save to wishlist'} onClick={() => toggleWishlist(product)}><FiHeart fill={isFavorite(product.id) ? 'currentColor' : 'none'} /></button>
          </div>
          <div className="fs-3 fw-bold text-brand mb-1">₹{product.price.toLocaleString('en-IN')}</div>
          <div className="small mb-3"><span className="text-warning">★★★★★</span> 4.6 (120 reviews)</div>

          <ColourSelector colours={product.colours} selected={colour} onSelect={setColour} names={colourNames} />
          {!photoAvailable && <p className="variant-photo-note" role="status">{photoMessage}</p>}
          <SizeSelector
            available={product.sizes}
            selected={size}
            onSelect={(s) => { setSize(s); setError(false); }}
            error={error}
          />

          <div className="quantity-picker mt-3">
            <span className="small fw-semibold">Quantity</span>
            <div className="qty">
              <button type="button" aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity((value) => Math.max(1, value - 1))}><FiMinus /></button>
              <span>{quantity}</span>
              <button type="button" aria-label="Increase quantity" onClick={() => setQuantity((value) => value + 1)}><FiPlus /></button>
            </div>
          </div>

          <a href="#size-guide" className="small text-brand">Size Guide</a>
          <div className="small mt-2">
            Availability: <span className="text-success fw-semibold">In Stock</span>
          </div>

          <ProductActions
            product={product}
            size={size}
            colourName={colourNames[colour]}
            onAddToCart={handleAdd}
            onBuyNow={() => handleAdd(true)}
          />
          {added && <div className="alert alert-success py-2 mt-3 small mb-0">Added to cart ✓</div>}
        </Col>

        <Col lg={2}>
          <SizeGuidePanel />
        </Col>
      </Row>

      <Row className="text-center small text-muted mt-5 g-3">
        <Col xs={4}><FiHeart className="fs-4 text-brand" /><div>Premium Quality</div></Col>
        <Col xs={4}><FiTruck className="fs-4 text-brand" /><div>Comfort Fit</div></Col>
        <Col xs={4}><FiRefreshCw className="fs-4 text-brand" /><div>Easy Returns</div></Col>
      </Row>
    </Container>
  );
}
