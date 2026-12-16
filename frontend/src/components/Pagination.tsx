import { Button } from './Button';

interface Props {
  page: number;
  totalPages: number;
  total: number;
  limit: number;
  onChange: (page: number) => void;
}

export function Pagination({ page, totalPages, total, limit, onChange }: Props) {
  if (total === 0) return null;
  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);
  return (
    <nav className="pagination" aria-label="Navigasi halaman tabel">
      <span className="muted" aria-live="polite">Menampilkan {from}–{to} dari {total} data</span>
      <div className="pagination-controls">
        <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Halaman sebelumnya">Sebelumnya</Button>
        <span className="pagination-page" aria-current="page">Halaman {page} dari {totalPages}</span>
        <Button size="sm" variant="secondary" disabled={page >= totalPages} onClick={() => onChange(page + 1)} aria-label="Halaman berikutnya">Berikutnya</Button>
      </div>
    </nav>
  );
}
