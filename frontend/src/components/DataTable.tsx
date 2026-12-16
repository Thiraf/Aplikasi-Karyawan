import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { EmptyState } from './EmptyState';
import { Spinner } from './Spinner';

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  width?: string;
  align?: 'left' | 'right' | 'center';
  /** Sembunyikan judul kolom secara visual (tetap dibacakan screen reader). */
  srOnlyHeader?: boolean;
}

interface DataTableProps<T> {
  /** Judul tabel untuk screen reader (WCAG 1.3.1). */
  caption: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string | number;
  loading?: boolean;
  emptyTitle?: string;
  emptyText?: string;
}

/**
 * Tabel generik dengan caption, header ber-scope, serta state loading & kosong.
 * Di layar sempit (<= 640px) setiap baris tampil sebagai kartu berlabel (lihat styles.css).
 */
/** Tinggi minimum area tabel agar tetap nyaman dibaca di layar pendek. */
const MIN_TABLE_HEIGHT = 280;

/**
 * Menghitung tinggi area tabel = sisa tinggi layar di bawah posisi tabel, dikurangi isi
 * kartu di bawahnya (pagination, padding). Hasilnya: kartu selalu sampai bawah layar
 * (rapi walau datanya sedikit), halaman tidak ikut bergeser, hanya baris tabel yang di-scroll. Nilai dipasang sebagai CSS variable
 * sehingga di smartphone (<= 640px) aturan CSS tetap bisa menonaktifkannya.
 */
function useFitToViewport(deps: unknown[]) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      const card = el.closest('.card') ?? el.parentElement;
      const content = el.closest('.content');
      const rect = el.getBoundingClientRect();
      const below =
        (card ? card.getBoundingClientRect().bottom - rect.bottom : 0) +
        (content ? parseFloat(getComputedStyle(content).paddingBottom) || 0 : 0);
      const top = rect.top + window.scrollY;
      const available = Math.floor(window.innerHeight - top - below);
      el.style.setProperty('--table-max-h', `${Math.max(MIN_TABLE_HEIGHT, available)}px`);
    };
    fit();
    window.addEventListener('resize', fit);
    // hitung ulang bila isi halaman di atas/bawah tabel berubah ukuran (filter, alert, pagination, font)
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
    observer?.observe(el.closest('.content') ?? document.body);
    return () => {
      window.removeEventListener('resize', fit);
      observer?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}

export function DataTable<T>({ caption, columns, rows, rowKey, loading, emptyTitle = 'Belum ada data', emptyText }: DataTableProps<T>) {
  const wrapRef = useFitToViewport([rows, loading]);
  return (
    // tabIndex: area yang bisa di-scroll harus bisa difokus agar dapat digulir dengan keyboard (WCAG 2.1.1)
    <div ref={wrapRef} className="table-wrap" role="region" aria-label={caption} tabIndex={0} aria-busy={loading || undefined}>
      {/* role eksplisit: semantik tabel tetap terbaca walau di smartphone baris ditampilkan sebagai kartu */}
      <table className="table" role="table">
        <caption className="sr-only">{caption}</caption>
        <thead role="rowgroup">
          <tr role="row">
            {columns.map((c) => (
              <th key={c.key} scope="col" role="columnheader" style={{ width: c.width, textAlign: c.align }}>
                {c.srOnlyHeader ? <span className="sr-only">{c.header}</span> : c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map((row) => (
            <tr key={rowKey(row)} role="row">
              {columns.map((c) => (
                <td key={c.key} role="cell" style={{ textAlign: c.align }} data-label={c.srOnlyHeader ? undefined : c.header} className={c.srOnlyHeader ? 'cell-actions' : undefined}>{c.render(row)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {loading && (
        <div className="table-overlay">
          <Spinner size={26} label="Memuat data tabel" />
        </div>
      )}
      {!loading && rows.length === 0 && <EmptyState title={emptyTitle} text={emptyText} />}
    </div>
  );
}
