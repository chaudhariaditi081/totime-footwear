import HeroSlider from '../components/home/HeroSlider';
import CategoryCards from '../components/home/CategoryCards';
import BestSellers from '../components/home/BestSellers';
import FeaturesStrip from '../components/home/FeaturesStrip';
import { useStoreSettings } from '../context/storeSettings.js';

export default function Home() {
  const { settings } = useStoreSettings();
  return (
    <>
      {settings.announcement && <div className="store-announcement" role="status">{settings.announcement}</div>}
      <HeroSlider />
      <CategoryCards />
      <BestSellers />
      <FeaturesStrip />
    </>
  );
}
