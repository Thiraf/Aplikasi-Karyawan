import { useEffect, useState } from 'react';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { DataTable, type Column } from '../../components/DataTable';
import { SelectField, TextField } from '../../components/FormField';
import { PageHeader } from '../../components/PageHeader';
import { Pagination } from '../../components/Pagination';
import { PhotoThumb } from '../../components/PhotoThumb';
import { useToast } from '../../components/Toast';
import { api, errorMessage } from '../../lib/api';
import { ATTENDANCE_LABEL, formatDate, formatTime, todayISO } from '../../lib/format';
import type { Attendance, Paginated } from '../../lib/types';
import { useDocumentTitle } from '../../lib/useDocumentTitle';

const LIMIT = 10;

export function HistoryPage() {
  useDocumentTitle('Riwayat Absensi');
  const toast = useToast();
  const [filters, setFilters] = useState({ from: todayISO(-30), to: todayISO(), type: '' });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<Paginated<Attendance> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .get<Paginated<Attendance>>('/attendances/me', {
        params: { page, limit: LIMIT, from: filters.from || undefined, to: filters.to || undefined, type: filters.type || undefined },
      })
      .then(({ data }) => !cancelled && setResult(data))
      .catch((err) => toast(errorMessage(err), 'error'))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [filters, page, toast]);

  const update = (key: keyof typeof filters, value: string) => {
    setPage(1);
    setFilters((f) => ({ ...f, [key]: value }));
  };

  const columns: Column<Attendance>[] = [
    { key: 'date', header: 'Tanggal', render: (a) => <strong>{formatDate(a.attendanceDate)}</strong> },
    { key: 'type', header: 'Jenis', render: (a) => <Badge tone={a.type === 'CHECK_IN' ? 'success' : 'info'}>{ATTENDANCE_LABEL[a.type]}</Badge> },
    { key: 'time', header: 'Jam', render: (a) => <span className="mono">{formatTime(a.attendedAt, true)} WIB</span> },
    { key: 'notes', header: 'Catatan', render: (a) => a.notes || <span className="muted">—</span> },
    { key: 'photo', header: 'Foto', align: 'center', width: '80px', render: (a) => <PhotoThumb src={a.photoUrl} caption={`Foto ${ATTENDANCE_LABEL[a.type].toLowerCase()} ${formatDate(a.attendanceDate)}`} /> },
  ];

  return (
    <>
      <PageHeader title="Riwayat Absensi" subtitle="Daftar check-in dan check-out WFH Anda." />
      <div className="card">
        <div className="filters" role="search" aria-label="Filter riwayat absensi">
          <TextField label="Dari tanggal" type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => update('from', e.target.value)} />
          <TextField label="Sampai tanggal" type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => update('to', e.target.value)} />
          <SelectField label="Jenis" value={filters.type} onChange={(e) => update('type', e.target.value)}>
            <option value="">Semua</option>
            <option value="CHECK_IN">Check-in</option>
            <option value="CHECK_OUT">Check-out</option>
          </SelectField>
          <Button variant="soft" icon="refresh" onClick={() => { setPage(1); setFilters({ from: '', to: '', type: '' }); }}>Reset</Button>
        </div>
        <DataTable caption="Riwayat absensi WFH Anda" columns={columns} rows={result?.data ?? []} rowKey={(a) => a.id} loading={loading} emptyTitle="Belum ada riwayat absensi" emptyText="Coba ubah rentang tanggal." />
        {result && <Pagination {...result.meta} onChange={setPage} />}
      </div>
    </>
  );
}
