import { useState } from 'react';
import ProductImage from './ProductImage';

export default function ImageGallery({ images, alt, fallbackMessage = 'Product image unavailable' }) {
  const [active, setActive] = useState(0);
  if (!images.length) {
    return <div className="main-img"><ProductImage src={null} alt={alt} fallbackMessage={fallbackMessage} /></div>;
  }
  return (
    <div className="gallery">
      <div className="thumbs">
        {images.map((src, i) => (
          <button
            key={i}
            className={`thumb ${i === active ? 'active' : ''}`}
            onClick={() => setActive(i)}
            aria-label={`View image ${i + 1}`}
          >
            <ProductImage src={src} alt={`${alt} image ${i + 1}`} />
          </button>
        ))}
      </div>
      <div className="main-img">
        <ProductImage src={images[active]} alt={alt} loading="eager" />
      </div>
    </div>
  );
}
