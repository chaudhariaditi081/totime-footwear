
export default function SizeGuidePanel() {
  return (
    <div className="size-guide" id="size-guide">
      <h6 className="fw-bold mb-3">Size &amp; Fit Guide</h6>
      <ol className="small ps-3">
        <li className="mb-2">Place your foot on a sheet of paper.</li>
        <li className="mb-2">Mark the longest point (heel to toe).</li>
        <li className="mb-2">Measure the length in cm.</li>
      </ol>
      <table className="table table-sm small mb-2">
        <thead><tr><th>UK</th><th>Foot (cm)</th></tr></thead>
        <tbody>
          <tr><td>5</td><td>23.5</td></tr>
          <tr><td>6</td><td>24.4</td></tr>
          <tr><td>7</td><td>25.2</td></tr>
          <tr><td>8</td><td>26.0</td></tr>
          <tr><td>9</td><td>26.8</td></tr>
          <tr><td>10</td><td>27.6</td></tr>
        </tbody>
      </table>
      <p className="small text-muted">Between two sizes? Choose the larger one.</p>
    </div>
  );
}
