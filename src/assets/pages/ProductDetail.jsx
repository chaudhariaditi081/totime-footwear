
import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Container, Row, Col } from 'react-bootstrap';
import {
  FiTruck,
  FiHeart,
  FiRefreshCw,
  FiMinus,
  FiPlus,
} from 'react-icons/fi';

import ImageGallery from '../components/product/ImageGallery';
import SizeSelector from '../components/product/SizeSelector';
import SizeGuidePanel from '../components/product/SizeGuidePanel';
import ProductActions from '../components/product/ProductActions';
import { setPageMetadata } from '../services/seo.js';

import {
  getProduct,
  getVariantStock,
  getColorImage,
} from '../services/catalogue.js';

import { useCart } from '../context/cartStore';

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [result, setResult] = useState(null);
  const [colour, setColour] = useState('');
  const [sizeSystem, setSizeSystem] = useState('');
  const [size, setSize] = useState(null);
  const [error, setError] = useState(false);
  const [cartError, setCartError] = useState('');
  const [added, setAdded] = useState(false);
  const [quantity, setQuantity] = useState(1);

  const {
    addToCart,
    toggleWishlist,
    isFavorite,
  } = useCart();

  useEffect(() => {
    let active = true;

    setPageMetadata({ title: 'Footwear Product | TIKE FOOTWEAR', description: 'Explore product details from TIKE FOOTWEAR.', canonicalPath: `/product/${id}` });

    getProduct(id)
      .then((productResult) => {
        if (!active) return;

        setResult({
          id,
          product: productResult,
        });

        const initialColor =
          productResult.imageColor ||
          productResult.colours[0] ||
          '';

        setColour(initialColor);

        const initialSystem =
          productResult.sizes[0]?.system || '';

        setSizeSystem(initialSystem);

        setSize(
          productResult.sizes.find(
            (entry) => entry.system === initialSystem
          ) ?? null
        );

        setQuantity(1);
        setError(false);
        setCartError('');
      })
      .catch((requestErrorValue) => {
        if (!active) return;

        setPageMetadata({
          title: 'Product unavailable | TIKE FOOTWEAR',
          description: 'This footwear product is not currently available.',
          canonicalPath: `/product/${id}`,
          noIndex: true,
        });

        setResult({
          id,
          notFound: requestErrorValue.status === 404,
          error:
            requestErrorValue.status === 404
              ? ''
              : requestErrorValue.message,
        });
      });

    return () => {
      active = false;
    };
  }, [id]);

  const isCurrentResult = result?.id === id;

  const product = isCurrentResult
    ? result.product
    : null;

  const loading = !isCurrentResult;

  const notFound =
    isCurrentResult && result.notFound;

  const requestError =
    isCurrentResult ? result.error : '';

  useEffect(() => {
    if (!product) return;

    setPageMetadata({
      title: `${product.name} | TIKE FOOTWEAR`,
      description: product.description || `Shop ${product.name} from TIKE FOOTWEAR.`,
      canonicalPath: `/product/${product.id}`,
      image: product.image,
      type: 'product',
    });
  }, [product]);

  useEffect(() => {
    if (!product) return undefined;
    const productUrl = new URL(`/product/${product.id}`, window.location.origin).href;
    const imagesForSchema = (product.images || []).map((image) => new URL(image, window.location.origin).href);
    const inStock = (product.variants || []).some((variant) => Number(variant.availableStock) > 0);
    const schema = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      description: product.description || `Shop ${product.name} from TIKE FOOTWEAR.`,
      image: imagesForSchema,
      sku: product.id,
      brand: { '@type': 'Brand', name: 'TIKE FOOTWEAR' },
      offers: {
        '@type': 'Offer',
        url: productUrl,
        priceCurrency: 'INR',
        price: product.price,
        availability: `https://schema.org/${inStock ? 'InStock' : 'OutOfStock'}`,
      },
    };
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.dataset.productSchema = 'true';
    script.textContent = JSON.stringify(schema);
    document.head.appendChild(script);
    return () => script.remove();
  }, [product]);

  if (loading) {
    return (
      <Container className="py-5" role="status">
        Loading product…
      </Container>
    );
  }

  if (notFound) {
    return (
      <Container className="py-5 text-center">
        <h3>Product unavailable</h3>
        <p className="text-muted">
          This product may be inactive or no longer available.
        </p>
        <Link to="/shop" className="btn btn-brand mt-3">
          Back to Shop
        </Link>
      </Container>
    );
  }

  if (requestError || !product) {
    return (
      <Container className="py-5 text-center">
        <h3>Could not load this product</h3>
        <p className="text-danger" role="alert">
          {requestError || 'Please try again.'}
        </p>
        <Link to="/shop" className="btn btn-brand mt-3">
          Back to Shop
        </Link>
      </Container>
    );
  }

  const selectedColor =
    product.colorOptions.find(
      (entry) =>
        (entry.hex || entry.name) === colour
    ) || null;

  const availableSizes = product.sizes.filter(
    (entry) => entry.system === sizeSystem
  );

  const variantStock = getVariantStock(
    product,
    size,
    selectedColor
  );

  const stock = Math.max(
    0,
    Math.floor(variantStock ?? 0)
  );

  const selectedColorImage = getColorImage(
    product,
    selectedColor
  );

  const images = selectedColorImage
    ? [selectedColorImage]
    : product.imageRecords
        .filter((image) => image.url)
        .map((image) => image.url)
        .concat(product.image ? [product.image] : [])
        .filter((image, index, all) => all.indexOf(image) === index);

  const photoMessage = selectedColorImage
    ? ''
    : selectedColor
      ? `A separate ${selectedColor.name} product photo is not available yet.`
      : 'Product photo is not available yet.';

  const isAvailable =
    Boolean(size?.id) &&
    Boolean(selectedColor?.id) &&
    stock > 0;

  const handleSizeChange = (nextSize) => {
    setSize(nextSize);
    setQuantity(1);
    setError(false);
    setCartError('');
    setAdded(false);
  };

  const handleAdd = async (buyNow = false) => {
    if (!size?.id) {
      setError(true);
      return;
    }

    if (!selectedColor?.id || stock < 1) {
      return;
    }

    if (quantity > stock) {
      setCartError(
        `Only ${stock} pairs are available for this size and colour.`
      );
      return;
    }

    setCartError('');

    try {
      await addToCart(
        product,
        size,
        selectedColor,
        quantity
      );

      setError(false);
      setAdded(true);

      if (buyNow === true) {
        navigate('/cart');
      }
    } catch (cartRequestError) {
      setCartError(
        cartRequestError.status === 401
          ? 'Your session expired. Sign in again to update your cart.'
          : cartRequestError.message
      );
    }
  };

  return (
    <Container className="py-4">
      <nav className="small text-muted mb-3">
        <Link to="/">Home</Link> /
        {' '}
        <Link to="/shop">Shop</Link> /
        {' '}
        {product.categoryName} /
        {' '}
        {product.name}
      </nav>

      <Row className="g-4">
        <Col lg={7}>
          <ImageGallery
            key={`${product.id}-${colour}`}
            images={images}
            alt={`${product.name}${selectedColor ? ` - ${selectedColor.name}` : ''}`}
            fallbackMessage={photoMessage}
          />
        </Col>

        <Col lg={3}>
          <div className="d-flex align-items-start justify-content-between gap-2">
            <h2 className="fw-bold">
              {product.name}
            </h2>

            <button
              type="button"
              className={`detail-favorite ${
                isFavorite(product.id) ? 'active' : ''
              }`}
              aria-label={
                isFavorite(product.id)
                  ? 'Remove from wishlist'
                  : 'Save to wishlist'
              }
              onClick={() => toggleWishlist(product)}
            >
              <FiHeart
                fill={
                  isFavorite(product.id)
                    ? 'currentColor'
                    : 'none'
                }
              />
            </button>
          </div>

          {product.description && (
            <p className="text-muted">
              {product.description}
            </p>
          )}

          <div className="fs-3 fw-bold text-brand mb-1">
            ₹{product.price.toLocaleString('en-IN')}
          </div>

          {product.sizes.some(
            (entry) => entry.system !== sizeSystem
          ) && (
            <div className="mb-3">
              <label
                className="small fw-semibold me-2"
                htmlFor="detail-size-system"
              >
                Size system
              </label>

              <select
                id="detail-size-system"
                className="form-select form-select-sm d-inline-block w-auto"
                value={sizeSystem}
                onChange={(event) => {
                  const nextSystem = event.target.value;

                  setSizeSystem(nextSystem);

                  setSize(
                    product.sizes.find(
                      (entry) =>
                        entry.system === nextSystem
                    ) ?? null
                  );

                  setQuantity(1);
                  setError(false);
                  setCartError('');
                  setAdded(false);
                }}
              >
                {[
                  ...new Set(
                    product.sizes.map(
                      (entry) => entry.system
                    )
                  ),
                ].map((system) => (
                  <option key={system} value={system}>
                    {system}
                  </option>
                ))}
              </select>
            </div>
          )}

          <SizeSelector
            available={availableSizes}
            selected={size}
            system={sizeSystem}
            onSelect={handleSizeChange}
            error={error}
          />

          <div className="quantity-picker mt-3">
            <span className="small fw-semibold">
              Quantity
            </span>

            <div className="qty">
              <button
                type="button"
                aria-label="Decrease quantity"
                disabled={quantity <= 1}
                onClick={() =>
                  setQuantity((value) =>
                    Math.max(1, value - 1)
                  )
                }
              >
                <FiMinus />
              </button>

              <span>{quantity}</span>

              <button
                type="button"
                aria-label="Increase quantity"
                disabled={
                  !isAvailable || quantity >= stock
                }
                onClick={() =>
                  setQuantity((value) =>
                    Math.min(stock, value + 1)
                  )
                }
              >
                <FiPlus />
              </button>
            </div>
          </div>

          <a href="#size-guide" className="small text-brand">
            Size Guide
          </a>

          <div className="small mt-2">
            Availability:{' '}
            <span
              className={`fw-semibold ${
                isAvailable
                  ? 'text-success'
                  : 'text-danger'
              }`}
            >
              {isAvailable
                ? `${stock} pairs available`
                : !size
                  ? 'Please select a size'
                  : 'This size and colour combination is unavailable'}
            </span>
          </div>

          {!isAvailable && size && selectedColor && (
            <div
              className="alert alert-warning py-2 mt-3 small"
              role="status"
            >
              Sorry, this selected size and colour is currently out of stock.
              Please choose another option.
            </div>
          )}

          {isAvailable ? (
            <ProductActions
              product={product}
              size={size}
              colourName={selectedColor?.name}
              onAddToCart={handleAdd}
              onBuyNow={() => handleAdd(true)}
            />
          ) : (
            <button
              className="btn btn-secondary w-100 mt-3"
              type="button"
              disabled
            >
              Out of stock
            </button>
          )}

          {cartError && (
            <div
              className="alert alert-danger py-2 mt-3 small"
              role="alert"
            >
              {cartError}{' '}
              {cartError.toLowerCase().includes('sign in') && (
                <Link to="/login">Sign in</Link>
              )}
            </div>
          )}

          {added && (
            <div className="alert alert-success py-2 mt-3 small mb-0">
              Added to cart ✓
            </div>
          )}
        </Col>

        <Col lg={2}>
          <SizeGuidePanel system={sizeSystem} />
        </Col>
      </Row>

      <Row className="text-center small text-muted mt-5 g-3">
        <Col xs={4}>
          <FiHeart className="fs-4 text-brand" />
          <div>Premium Quality</div>
        </Col>

        <Col xs={4}>
          <FiTruck className="fs-4 text-brand" />
          <div>Comfort Fit</div>
        </Col>

        <Col xs={4}>
          <FiRefreshCw className="fs-4 text-brand" />
          <div>Return conditions pending confirmation</div>
        </Col>
      </Row>
    </Container>
  );
}
