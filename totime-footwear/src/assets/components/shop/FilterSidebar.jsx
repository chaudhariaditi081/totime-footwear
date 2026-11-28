import { products } from '../../data/products';

const categoryLabels = { Formal: 'Formal shoes', Casual: 'Casual shoes', Sports: 'Sports shoes', Sandals: 'Sandals', Slippers: 'Slippers', Heels: 'Heels', Ethnic: 'Ethnic footwear' };
const categories = [
  { value: 'sneakers', label: 'Sneakers' },
  ...[...new Set(products.map((product) => product.category))].map((value) => ({ value, label: categoryLabels[value] || value })),
];
const sizes = [...new Set(products.flatMap((product) => product.sizes))].sort((a, b) => a - b);
const colours = [...new Set(products.flatMap((product) => product.colours))];
const colourLabels = { '#222': 'Black', '#1c1a17': 'Black', '#fff': 'White', '#e75a9a': 'Pink', '#e8c9a8': 'Beige', '#6b4226': 'Brown', '#cf6a2b': 'Rust', '#c0392b': 'Red', '#888': 'Grey', '#999': 'Grey', '#b9a48f': 'Taupe', '#c08a55': 'Tan' };
const prices = [
  { label: '₹0 – ₹1,000', value: '0-1000' },
  { label: '₹1,001 – ₹2,000', value: '1001-2000' },
  { label: '₹2,001+', value: '2001+' },
];

export default function FilterSidebar({ filters, toggle, clear }) {
  const activeCount = Object.values(filters).reduce((count, values) => count + values.length, 0);
  return (
    <aside className="filters">
      <div className="filter-heading">
        <div><span className="eyebrow">FIND YOUR PAIR</span><h5 className="fw-bold mb-0">Filters{activeCount > 0 && <span className="filter-count">{activeCount}</span>}</h5></div>
        <button type="button" className="filter-clear" onClick={clear} disabled={activeCount === 0}>Clear all</button>
      </div>

      <h6 className="filter-title">Category</h6>
      {categories.map(({ value, label }) => (
        <label key={value} className="filter-check">
          <input type="checkbox" checked={filters.categories.includes(value)} onChange={() => toggle('categories', value)} />
          <span>{label}</span>
        </label>
      ))}

      <h6 className="filter-title">Size</h6>
      <div className="d-flex flex-wrap gap-2">
        {sizes.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={filters.sizes.includes(s)}
            className={`size-box ${filters.sizes.includes(s) ? 'active' : ''}`}
            onClick={() => toggle('sizes', s)}
          >
            {s}
          </button>
        ))}
      </div>

      <h6 className="filter-title">Colour</h6>
      <div className="d-flex flex-wrap gap-2 filter-swatches">
        {colours.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={colourLabels[c] || `Colour ${c}`}
            title={colourLabels[c] || c}
            aria-pressed={filters.colours.includes(c)}
            className={`swatch ${filters.colours.includes(c) ? 'active' : ''}`}
            style={{ background: c }}
            onClick={() => toggle('colours', c)}
          />
        ))}
      </div>

      <h6 className="filter-title">Price</h6>
      {prices.map((p) => (
        <label key={p.value} className="filter-check">
          <input type="checkbox" checked={filters.prices.includes(p.value)} onChange={() => toggle('prices', p.value)} />
          <span>{p.value === '0-1000' ? `${String.fromCharCode(8377)}0 – ${String.fromCharCode(8377)}1,000` : p.value === '1001-2000' ? `${String.fromCharCode(8377)}1,001 – ${String.fromCharCode(8377)}2,000` : `${String.fromCharCode(8377)}2,001+`}</span>
        </label>
      ))}
    </aside>
  );
}
