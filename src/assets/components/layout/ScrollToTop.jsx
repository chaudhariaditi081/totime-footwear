import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { setPageMetadata } from '../../services/seo.js';

export default function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
    if (pathname.startsWith('/product/')) return;
    const pages = {
      '/': ['TIKE FOOTWEAR | Everyday comfort, timeless style', 'Shop comfortable everyday footwear from TIKE FOOTWEAR. Explore sneakers, formal shoes, sandals and more.'],
      '/shop': ['Shop Footwear | TIKE FOOTWEAR', 'Browse comfortable everyday footwear, sneakers, formal shoes and sandals from TIKE FOOTWEAR.'],
      '/about': ['Our Story | TIKE FOOTWEAR', 'Learn about TIKE FOOTWEAR and our focus on comfort, quality and everyday style.'],
      '/contact': ['Contact | TIKE FOOTWEAR', 'Contact TIKE FOOTWEAR for product, order and store support.'],
      '/cart': ['Your Cart | TIKE FOOTWEAR', 'Review your selected footwear and quantities in your TIKE FOOTWEAR shopping cart.'],
      '/checkout': ['Checkout | TIKE FOOTWEAR', 'Enter delivery details and review your TIKE FOOTWEAR order.'],
      '/wishlist': ['Saved Favourites | TIKE FOOTWEAR', 'View footwear saved to your TIKE FOOTWEAR favourites list.'],
      '/profile': ['Your Account | TIKE FOOTWEAR', 'Manage your TIKE FOOTWEAR profile details and view your saved shopping items.'],
      '/login': ['Sign In or Register | TIKE FOOTWEAR', 'Sign in to your TIKE FOOTWEAR account or create a new account.'],
      '/policy/privacy': ['Privacy Policy | TIKE FOOTWEAR', 'Read the TIKE FOOTWEAR privacy policy, including information about personal data, payments and customer rights.'],
    };
    const isPrivatePage = ['/cart', '/checkout', '/wishlist', '/profile', '/login', '/admin', '/notifications'].includes(pathname) || pathname.startsWith('/order-confirmation/');
    const [title, description] = pages[pathname] || (pathname.startsWith('/order-confirmation/') ? ['Order Received | TIKE FOOTWEAR', 'Your TIKE FOOTWEAR order confirmation.'] : pathname.startsWith('/policy/') ? ['Customer Policies | TIKE FOOTWEAR', 'Read TIKE FOOTWEAR privacy, shipping, return and refund policies.'] : pathname === '/admin' ? ['Admin Dashboard | TIKE FOOTWEAR', 'TIKE FOOTWEAR store administration.'] : ['Page Not Found | TIKE FOOTWEAR', 'The page you are looking for could not be found.']);
    setPageMetadata({ title, description, canonicalPath: pathname, noIndex: isPrivatePage || !pages[pathname] && !pathname.startsWith('/policy/') });
  }, [pathname]);
  return null;
}
