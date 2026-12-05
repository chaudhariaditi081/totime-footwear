
const guideRows = [
  { uk: 5, us: 6, eu: 39, cm: '23.5' },
  { uk: 6, us: 7, eu: 40, cm: '24.4' },
  { uk: 7, us: 8, eu: 41, cm: '25.2' },
  { uk: 8, us: 9, eu: 42, cm: '26.0' },
  { uk: 9, us: 10, eu: 43, cm: '26.8' },
  { uk: 10, us: 11, eu: 44, cm: '27.6' },
];

export default function SizeGuidePanel({ system = 'UK' }) {
  const sizeKey = system.toLowerCase();
  return (
    <div className="size-guide" id="size-guide">
      <h6 className="fw-bold mb-3">Size &amp; Fit Guide</h6>
      <ol className="small ps-3">
        <li className="mb-2">Place your foot on a sheet of paper.</li>
        <li className="mb-2">Mark the longest point (heel to toe).</li>
        <li className="mb-2">Measure the length in cm.</li>
      </ol>
      <table className="table table-sm small mb-2">
        <thead><tr><th>{system}</th><th>Foot (cm)</th></tr></thead>
        <tbody>{guideRows.map((row) => (
          <tr key={row.uk}><td>{row[sizeKey]}</td><td>{row.cm}</td></tr>
        ))}</tbody>
      </table>
      <p className="small text-muted">Between two sizes? Choose the larger one.</p>
    </div>
  );
}
