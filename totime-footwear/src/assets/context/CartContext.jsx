import { useState, useEffect } from 'react';
import { CartContext } from './cartStore';

const load = () => {
  try {
    return JSON.parse(localStorage.getItem('totime-cart')) || [];
  } catch {
    return [];
  }
};

const loadWishlist = () => {
  try {
    return JSON.parse(localStorage.getItem('totime-wishlist')) || [];
  } catch {
    return [];
  }
};

export function CartProvider({ children }) {
  const [items, setItems] = useState(load);
  const [wishlist, setWishlist] = useState(loadWishlist);

  useEffect(() => {
    localStorage.setItem('totime-cart', JSON.stringify(items));
  }, [items]);

  useEffect(() => {
    localStorage.setItem('totime-wishlist', JSON.stringify(wishlist));
  }, [wishlist]);

  const sameLine = (i, id, size, colour) => i.id === id && i.size === size && i.colour === colour;

  const addToCart = (product, size, colour, quantity = 1) => {
    const selectedImage = product.imageColor === colour ? product.image : null;
    setItems((prev) => {
      const found = prev.find((i) => sameLine(i, product.id, size, colour));
      if (found) {
        return prev.map((i) => (i === found ? { ...i, image: selectedImage, qty: i.qty + quantity } : i));
      }
      return [...prev, { id: product.id, name: product.name, price: product.price, image: selectedImage, size, colour, qty: quantity }];
    });
  };

  const updateQty = (item, delta) =>
    setItems((prev) =>
      prev
        .map((i) => (sameLine(i, item.id, item.size, item.colour) ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0)
    );

  const removeItem = (item) =>
    setItems((prev) => prev.filter((i) => !sameLine(i, item.id, item.size, item.colour)));

  const clearCart = () => setItems([]);

  const toggleWishlist = (product) => setWishlist((prev) =>
    prev.some((item) => item.id === product.id)
      ? prev.filter((item) => item.id !== product.id)
      : [...prev, product],
  );
  const isFavorite = (id) => wishlist.some((item) => item.id === id);

  const count = items.reduce((sum, i) => sum + i.qty, 0);
  const total = items.reduce((sum, i) => sum + i.qty * i.price, 0);

  return (
    <CartContext.Provider value={{ items, addToCart, updateQty, removeItem, clearCart, count, total, wishlist, toggleWishlist, isFavorite }}>
      {children}
    </CartContext.Provider>
  );
}

