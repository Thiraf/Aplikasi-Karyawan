import { useEffect, useState } from 'react';
import { Avatar } from '../../components/Avatar';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { DataTable, type Column } from '../../components/DataTable';
import { SelectField, TextField } from '../../components/FormField';
import { Icon } from '../../components/Icon';
import { PageHeader } from '../../components/PageHeader';
import { Pagination } from '../../components/Pagination';
import { PhotoThumb } from '../../components/PhotoThumb';
import { useToast } from '../../components/Toast';
import { api, errorMessage } from '../../lib/api';
import { ATTENDANCE_LABEL, formatDate, formatTime, todayISO } from '../../lib/format';
import { RoleBadge } from '../../components/RoleBadge';
import type { Attendance, Paginated } from '../../lib/types';
import { useDocumentTitle } from '../../lib/useDocumentTitle';

const LIMIT = 15;
/** role: '' = semua, atau salah satu hak akses (SUPER_ADMIN / ADMIN / EMPLOYEE). */
const DEFAULT_FILTERS = { from: todayISO(-6), to: todayISO(), role: '', type: '' };

/** Monitoring absensi seluruh karyawan (view only). */
export function AttendanceMonitorPage() {
  useDocumentTitle('Monitoring Absensi');
  const toast = useToast();
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<Paginated<Attendance> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .get<Paginated<Attendance>>('/attendances', {
        params: {
          page,
          limit: LIMIT,
          from: filters.from || undefined,
          to: filters.to || undefined,
          role: filters.role || undefined,
          type: filters.type || undefined,
        },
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
    {
      key: 'emp', header: 'Karyawan', render: (a) => (
        <div className="person">
          <Avatar name={a.employee?.fullName ?? '?'} size={34} />
          <div><strong>{a.employee?.fullName ?? '(dihapus)'}</strong><span>{a.employee?.employeeCode} • {a.employee?.department ?? '—'}</span></div>
        </div>
      ),
    },
    { key: 'role', header: 'Akses', render: (a) => (a.employee ? <RoleBadge role={a.employee.role} /> : <span className="muted">—</span>) },
    { key: 'date', header: 'Tanggal', render: (a) => formatDate(a.attendanceDate, 'short') },
    { key: 'type', header: 'Jenis', render: (a) => <Badge tone={a.type === 'CHECK_IN' ? 'success' : 'info'}>{ATTENDANCE_LABEL[a.type]}</Badge> },
    { key: 'time', header: 'Jam', render: (a) => <span className="mono">{formatTime(a.attendedAt, true)} WIB</span> },
    { key: 'notes', header: 'Catatan', render: (a) => <span className="clamp">{a.notes || <span className="muted">—</span>}</span> },
    { key: 'photo', header: 'Bukti', align: 'center', width: '80px', render: (a) => <PhotoThumb src={a.photoUrl} caption={`Foto ${ATTENDANCE_LABEL[a.type].toLowerCase()} ${a.employee?.fullName ?? ''}, ${formatDate(a.attendanceDate, 'short')} pukul ${formatTime(a.attendedAt)} WIB`} /> },
  ];

  return (
    <>
      <PageHeader
        title="Monitoring Absensi"
        subtitle="Pantau absensi WFH yang telah disubmit karyawan."
        actions={<Badge tone="neutral"><Icon name="clipboard" size={14} /> Hanya lihat</Badge>}
      />
      <div className="card">
        <div className="filters" role="search" aria-label="Filter data absensi">
          <TextField label="Dari tanggal" type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => update('from', e.target.value)} />
          <TextField label="Sampai tanggal" type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => update('to', e.target.value)} />
          <SelectField label="Hak akses" value={filters.role} onChange={(e) => update('role', e.target.value)}>
            <option value="">Semua</option>
            <option value="SUPER_ADMIN">Super Admin</option>
            <option value="ADMIN">Admin HRD</option>
            <option value="EMPLOYEE">Karyawan</option>
          </SelectField>
          <SelectField label="Jenis" value={filters.type} onChange={(e) => update('type', e.target.value)}>
            <option value="">Semua</option>
            <option value="CHECK_IN">Check-in</option>
            <option value="CHECK_OUT">Check-out</option>
          </SelectField>
          <Button variant="soft" icon="refresh" onClick={() => { setPage(1); setFilters(DEFAULT_FILTERS); }}>Reset</Button>
        </div>
        <DataTable caption="Data absensi seluruh karyawan" columns={columns} rows={result?.data ?? []} rowKey={(a) => a.id} loading={loading} emptyTitle="Tidak ada data absensi" emptyText="Coba ubah filter tanggal atau hak akses." />
        {result && <Pagination {...result.meta} onChange={setPage} />}
      </div>
    </>
  );
}
