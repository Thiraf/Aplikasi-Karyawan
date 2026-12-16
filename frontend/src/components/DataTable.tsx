import type { ReactNode } from 'react';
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

/** Tabel generik dengan caption, header ber-scope, serta state loading & kosong. */
export function DataTable<T>({ caption, columns, rows, rowKey, loading, emptyTitle = 'Belum ada data', emptyText }: DataTableProps<T>) {
  return (
    <div className="table-wrap" aria-busy={loading || undefined}>
      <table className="table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col" style={{ width: c.width, textAlign: c.align }}>
                {c.srOnlyHeader ? <span className="sr-only">{c.header}</span> : c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((c) => (
                <td key={c.key} style={{ textAlign: c.align }} data-label={c.header}>{c.render(row)}</td>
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
