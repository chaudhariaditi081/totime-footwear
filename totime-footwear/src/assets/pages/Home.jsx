import HeroSlider from '../components/home/HeroSlider';
import CategoryCards from '../components/home/CategoryCards';
import BestSellers from '../components/home/BestSellers';
import FeaturesStrip from '../components/home/FeaturesStrip';

export default function Home() {
  return (
    <>
      <HeroSlider />
      <CategoryCards />
      <BestSellers />
      <FeaturesStrip />
    </>
  );
}