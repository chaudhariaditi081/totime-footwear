const photo = (id) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=85`;

const images = [
  photo('photo-1576133384936-ea17c54e9fd4'),
  photo('photo-1687585612091-5554b00c50a9'),
  photo('photo-1542291026-7eec264c27ff'),
  photo('photo-1543163521-1bf539c55dd2'),
  photo('photo-1596702876489-9d11e5806161'),
  photo('photo-1790034552610-3a2234d5c3c8'),
  null,
  photo('photo-1727561141779-99b40066fcff'),
];

const product = (id, name, category, price, colours, sizes, audience = 'men') => {
  const image = images[(id - 1) % images.length];
  return { id, name, category, price, colours, sizes, audience, image, imageColor: colours[0], images: [image] };
};

export const products = [
  product(1, 'Classic Leather Formal', 'Formal', 2499, ['#222', '#6b4226', '#b9a48f'], [6, 7, 8, 9, 10], 'men'),
  product(2, 'Everyday Court Sneaker', 'Casual', 1999, ['#fff', '#222', '#b9a48f'], [5, 6, 7, 8, 9], 'women'),
  product(3, 'Velocity Running Shoe', 'Sports', 2299, ['#c0392b', '#222', '#888'], [6, 7, 8, 9, 10], 'men'),
  product(4, 'Luna Cross Strap Sandal', 'Sandals', 1799, ['#e8c9a8', '#cf6a2b', '#222'], [5, 6, 7, 8], 'women'),
  product(5, 'Sculpted Block Heel', 'Heels', 2499, ['#222', '#e75a9a', '#b9a48f'], [4, 5, 6, 7], 'women'),
  product(6, 'Cloud Soft Slides', 'Slippers', 999, ['#c08a55', '#222', '#fff'], [5, 6, 7, 8, 9], 'men'),
  product(7, 'Everyday Ethnic Jutti', 'Ethnic', 1699, ['#c08a55', '#6b4226', '#e8c9a8'], [5, 6, 7, 8], 'women'),
  product(8, 'City Canvas Slip-On', 'Casual', 1899, ['#222', '#b9a48f', '#fff'], [6, 7, 8, 9, 10], 'men'),
];
