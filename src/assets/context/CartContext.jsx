import { useCallback, useEffect, useMemo, useState } from 'react';
import { CartContext } from './cartStore';
import { useAuth } from './authContextValue.js';
import { apiRequest } from '../services/api.js';

const EMPTY_CART = { items: [], itemCount: 0, subtotal: 0 };

function normalizeCartItem(item) {
  return {
    id: item.productId,
    productId: item.productId,
    cartItemId: item.id,
    inventoryId: item.inventoryId,
    name: item.productName,
    slug: item.productSlug,
    image: item.imageUrl,
    sizeId: item.size.id,
    size: Number(item.size.value),
    sizeSystem: item.size.system,
    colorId: item.color.id,
    colour: item.color.hex || item.color.name,
    colorName: item.color.name,
    qty: Number(item.quantity),
    price: Number(item.unitPrice),
    subtotal: Number(item.subtotal),
    availableStock: Number(item.availableStock),
    isActive: item.isActive,
  };
}

function normalizeCart(cart) {
  return {
    ...cart,
    items: (cart.items || []).map(normalizeCartItem),
    subtotal: Number(cart.subtotal || 0),
  };
}

export function CartProvider({ children }) {
  const { token, user, loading: authLoading, logout } = useAuth();
  const [cartResult, setCartResult] = useState(null);
  const [actionError, setActionError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [pending, setPending] = useState(false);

  useEffect(() => {
    // The former cart was browser-only. The server cart is now authoritative.
    localStorage.removeItem('totime-cart');
  }, []);

  useEffect(() => {
    if (authLoading || !token || user?.role !== 'CUSTOMER') return undefined;
    let active = true;
    apiRequest('/cart', { token })
      .then((cart) => { if (active) setCartResult({ token, cart: normalizeCart(cart), error: '' }); })
      .catch((error) => {
        if (!active) return;
        setCartResult({ token, cart: EMPTY_CART, error: error.message });
        if (error.status === 401) logout();
      });
    return () => { active = false; };
  }, [authLoading, token, user?.role, logout]);

  const isCustomer = Boolean(token && user?.role === 'CUSTOMER');
  const resultIsCurrent = isCustomer && cartResult?.token === token;
  const cart = resultIsCurrent ? cartResult.cart : EMPTY_CART;
  const loading = authLoading || (isCustomer && !resultIsCurrent);
  const error = actionError || (resultIsCurrent ? cartResult.error : '');
  const items = cart.items;
  const count = items.reduce((sum, item) => sum + item.qty, 0);
  const total = cart.subtotal;

  const perform = useCallback(async (path, options, message) => {
    if (!token || user?.role !== 'CUSTOMER') {
      const errorValue = new Error('Sign in with a customer account to use your cart.');
      setActionError(errorValue.message);
      setActionMessage('');
      throw errorValue;
    }
    setPending(true);
    setActionError('');
    setActionMessage('');
    try {
      const result = await apiRequest(path, { ...options, token });
      setCartResult({ token, cart: normalizeCart(result), error: '' });
      setActionMessage(message);
      return result;
    } catch (errorValue) {
      setActionError(errorValue.message);
      if (errorValue.status === 401) logout();
      throw errorValue;
    } finally {
      setPending(false);
    }
  }, [token, user?.role, logout]);

  const addToCart = useCallback((product, size, color, quantity = 1) => {
    if (!size?.id || !color?.id) {
      const errorValue = new Error('This product size and colour selection is unavailable.');
      setActionError(errorValue.message);
      return Promise.reject(errorValue);
    }
    return perform('/cart', {
      method: 'POST',
      body: JSON.stringify({ productId: product.id, sizeId: size.id, colorId: color.id, quantity }),
    }, 'Item added to your cart.');
  }, [perform]);

  const updateQty = useCallback((item, delta) => {
    const quantity = item.qty + delta;
    if (quantity < 1) return perform(`/cart/${item.cartItemId}`, { method: 'DELETE' }, 'Item removed from your cart.');
    if (quantity > item.availableStock) {
      const errorValue = new Error(`Only ${item.availableStock} item(s) are currently available.`);
      setActionError(errorValue.message);
      setActionMessage('');
      return Promise.reject(errorValue);
    }
    return perform(`/cart/${item.cartItemId}`, {
      method: 'PUT',
      body: JSON.stringify({ quantity }),
    }, 'Cart quantity updated.');
  }, [perform]);

  const removeItem = useCallback((item) => perform(`/cart/${item.cartItemId}`, { method: 'DELETE' }, 'Item removed from your cart.'), [perform]);
  const clearCart = useCallback(() => {
    if (!isCustomer) return Promise.resolve(EMPTY_CART);
    return perform('/cart', { method: 'DELETE' }, 'Your cart has been cleared.');
  }, [isCustomer, perform]);

  const [savedWishlist, setSavedWishlist] = useState(() => {
    try { return JSON.parse(localStorage.getItem('totime-wishlist')) || []; } catch { return []; }
  });
  useEffect(() => { localStorage.setItem('totime-wishlist', JSON.stringify(savedWishlist)); }, [savedWishlist]);
  const toggleWishlist = useCallback((product) => setSavedWishlist((previous) => previous.some((item) => item.id === product.id)
    ? previous.filter((item) => item.id !== product.id)
    : [...previous, product]), []);
  const isFavorite = useCallback((id) => savedWishlist.some((item) => item.id === id), [savedWishlist]);

  const value = useMemo(() => ({
    items, addToCart, updateQty, removeItem, clearCart, count, total,
    wishlist: savedWishlist, toggleWishlist, isFavorite,
    loading, pending, error, actionMessage, isCustomer,
  }), [items, addToCart, updateQty, removeItem, clearCart, count, total, savedWishlist, toggleWishlist, isFavorite, loading, pending, error, actionMessage, isCustomer]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
