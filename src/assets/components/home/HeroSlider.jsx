import { Container } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { FiArrowRight } from 'react-icons/fi';
import { useState } from 'react';
import { featuredShoeImage } from '../../data/siteAssets';

export default function HeroSlider() {
  const [imageFailed, setImageFailed] = useState(false);
  return (
    <section className="hero">
      {!imageFailed && <img className="hero-photo" src={featuredShoeImage} alt="White running shoe with orange accents on a light background" fetchPriority="high" onError={() => setImageFailed(true)} />}
      <Container className="hero-content">
        <div className="hero-text">
          <span className="eyebrow">MADE FOR EVERY DAY</span>
          <h1>Step into<br /><span className="text-brand">better style.</span></h1>
          <p>Comfort. Confidence. TIKE FOOTWEAR.</p>
          <Link to="/shop" className="btn btn-brand px-4 py-2">Explore footwear <FiArrowRight /></Link>
        </div>
        {imageFailed && <span className="hero-image-message" role="status">Footwear image unavailable</span>}
      </Container>
    </section>
  );
}
