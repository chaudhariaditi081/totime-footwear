export default function SizeSelector({ available, selected, onSelect, error, system }) {
  return (
    <div className="mb-2">
      <div className="fw-semibold small mb-2">Size{system ? ` (${system})` : ''}:</div>
      <div className="d-flex flex-wrap gap-2">
        {available.map((size) => <button key={size.id} type="button" className={`size-box lg ${selected?.id === size.id ? 'active' : ''}`} aria-pressed={selected?.id === size.id} onClick={() => onSelect(size)}>{size.value}</button>)}
      </div>
      {available.length === 0 && <div className="small text-muted">No sizes are currently available.</div>}
      {error && <div className="text-danger small mt-2">Please select a size.</div>}
    </div>
  );
}
