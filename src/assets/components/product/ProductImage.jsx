import { useState } from 'react';

export default function ProductImage({ src, alt, className = '', loading = 'lazy', fallbackMessage = 'Product image unavailable' }) {
  const [failedSrc, setFailedSrc] = useState('');
  if (!src || failedSrc === src) {
    return <div className={`product-image-fallback ${className}`} role="img" aria-label={fallbackMessage}><span>{fallbackMessage}</span></div>;
  }
  return <img className={className} src={src} alt={alt} loading={loading} decoding="async" onError={() => setFailedSrc(src)} />;
}
