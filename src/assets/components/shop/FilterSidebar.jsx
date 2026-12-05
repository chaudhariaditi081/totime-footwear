const priceRanges = [
  { label: '₹0 – ₹1,000', value: '0-1000' },
  { label: '₹1,000.01 – ₹2,000', value: '1000.01-2000' },
  { label: 'Above ₹2,000', value: '2000.01+' },
];

export default function FilterSidebar({ filters, toggle, clear, categories, categoryLoading, categoryError, sizes }) {
  const activeCount = Number(Boolean(filters.categoryId)) + Number(Boolean(filters.size)) + Number(Boolean(filters.priceRange));
  return (
    <aside className="filters">
      <div className="filter-heading">
        <div><span className="eyebrow">FIND YOUR PAIR</span><h5 className="fw-bold mb-0">Filters{activeCount > 0 && <span className="filter-count">{activeCount}</span>}</h5></div>
        <button type="button" className="filter-clear" onClick={clear} disabled={activeCount === 0}>Clear all</button>
      </div>

      <h6 className="filter-title">Category</h6>
      {categoryLoading && <p className="small text-muted">Loading categories…</p>}
      {categoryError && <p className="small text-danger" role="alert">Categories could not be loaded.</p>}
      {!categoryLoading && categories.map((category) => (
        <label key={category.id} className="filter-check">
          <input type="checkbox" checked={filters.categoryId === category.id} onChange={() => toggle('categories', category.id)} />
          <span>{category.name}</span>
        </label>
      ))}

      <h6 className="filter-title">Size</h6>
      <div className="d-flex flex-wrap gap-2">
        {sizes.map((size) => <button key={size} type="button" aria-pressed={filters.size === size} className={`size-box ${filters.size === size ? 'active' : ''}`} onClick={() => toggle('sizes', size)}>{size}</button>)}
        {!sizes.length && <span className="small text-muted">Sizes appear when products load.</span>}
      </div>

      <h6 className="filter-title">Price</h6>
      {priceRanges.map((price) => <label key={price.value} className="filter-check"><input type="checkbox" checked={filters.priceRange === price.value} onChange={() => toggle('prices', price.value)} /><span>{price.label}</span></label>)}
    </aside>
  );
}
