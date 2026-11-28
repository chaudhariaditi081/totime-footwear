const allSizes = [5, 6, 7, 8, 9, 10];

export default function SizeSelector({ available, selected, onSelect, error }) {
  return (
    <div className="mb-2">
      <div className="fw-semibold small mb-2">Size (UK):</div>
      <div className="d-flex flex-wrap gap-2">
        {allSizes.map((s) => {
          const ok = available.includes(s);
          return (
            <button
              key={s}
              disabled={!ok}
              className={`size-box lg ${selected === s ? 'active' : ''} ${!ok ? 'soldout' : ''}`}
              onClick={() => onSelect(s)}
            >
              {s}
            </button>
          );
        })}
      </div>
      {error && <div className="text-danger small mt-2">Please select a size.</div>}
    </div>
  );
}