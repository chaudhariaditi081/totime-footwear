import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { products } from '../../data/products';

export default function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
    const productId = Number(pathname.split('/').pop());
    const product = pathname.startsWith('/product/') ? products.find((item) => item.id === productId) : null;
    const pages = {
      '/': ['TO TIME Footwear | Everyday comfort, timeless style', 'Shop comfortable everyday footwear from TO TIME. Explore sneakers, formal shoes, sandals and more.'],
      '/shop': ['Shop Footwear | TO TIME Footwear', 'Browse the TO TIME footwear collection. Filter by style, size, colour and price.'],
      '/about': ['Our Story | TO TIME Footwear', 'Learn about TO TIME Footwear and our focus on comfort, quality and everyday style.'],
      '/contact': ['Contact | TO TIME Footwear', 'Contact TO TIME Footwear for product, order and store support.'],
      '/cart': ['Your Cart | TO TIME Footwear', 'Review your selected footwear and quantities in your TO TIME shopping cart.'],
      '/wishlist': ['Saved Favourites | TO TIME Footwear', 'View footwear saved to your TO TIME favourites list.'],
      '/profile': ['Your Account | TO TIME Footwear', 'Manage your TO TIME profile details and view your saved shopping items.'],
      '/login': ['Sign In or Register | TO TIME Footwear', 'Sign in to your TO TIME account or create a new account.'],
    };
    const [title, description] = product
      ? [`${product.name} | TO TIME Footwear`, `Shop ${product.name} from TO TIME Footwear. Available in multiple colours and sizes.`]
      : pages[pathname] || (pathname.startsWith('/policy/') ? ['Customer Information | TO TIME Footwear', 'Read TO TIME Footwear shipping, returns and customer service information.'] : ['Page Not Found | TO TIME Footwear', 'The page you are looking for could not be found.']);
    document.title = title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', description);
  }, [pathname]);
  return null;
}
