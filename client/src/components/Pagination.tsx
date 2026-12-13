interface Props {
  page: number;
  limit: number;
  total: number;
  onChange: (page: number) => void;
}

export default function Pagination({ page, limit, total, onChange }: Props) {
  const pages = Math.ceil(total / limit);
  if (pages <= 1 && page === 1) return null;

  return (
    <div className="booking-actions">
      <button type="button" className="btn btn-outline" disabled={page === 1}
        onClick={() => onChange(page - 1)}>Previous</button>
      <span>Page {page} of {Math.max(1, pages)}</span>
      <button type="button" className="btn btn-outline" disabled={page >= pages}
        onClick={() => onChange(page + 1)}>Next</button>
    </div>
  );
}
