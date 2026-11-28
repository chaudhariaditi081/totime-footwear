export default function ColourSelector({ colours, selected, onSelect, names }) {
  return (
    <div className="mb-3">
      <div className="fw-semibold small mb-2">Colour: <span className="text-muted">{names[selected] || ''}</span></div>
      <div className="d-flex gap-2">
        {colours.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={names[c] || c}
            aria-pressed={selected === c}
            className={`swatch lg ${selected === c ? 'active' : ''}`}
            style={{ background: c }}
            onClick={() => onSelect(c)}
          />
        ))}
      </div>
    </div>
  );
}
