import { Form } from 'react-bootstrap';

export default function SortDropdown({ sort, setSort }) {
  return (
    <div className="d-flex align-items-center gap-2">
      <span className="small text-muted text-nowrap">Sort by:</span>
      <Form.Select size="sm" value={sort} onChange={(e) => setSort(e.target.value)}>
        <option value="newest">Newest</option>
        <option value="price_asc">Price: Low to High</option>
        <option value="price_desc">Price: High to Low</option>
      </Form.Select>
    </div>
  );
}
