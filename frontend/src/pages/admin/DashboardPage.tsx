import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Avatar } from '../../components/Avatar';
import { Badge } from '../../components/Badge';
import { DataTable, type Column } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { PhotoThumb } from '../../components/PhotoThumb';
import { StatCard } from '../../components/StatCard';
import { useToast } from '../../components/Toast';
import { api, errorMessage } from '../../lib/api';
import { ATTENDANCE_LABEL, formatDate, formatTime, todayISO } from '../../lib/format';
import type { Attendance, DailyStats, Paginated } from '../../lib/types';
import { useDocumentTitle } from '../../lib/useDocumentTitle';

export function DashboardPage() {
  useDocumentTitle('Dashboard HRD');
  const toast = useToast();
  const [stats, setStats] = useState<DailyStats | null>(null);
  const [recent, setRecent] = useState<Attendance[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const today = todayISO();
    Promise.all([
      api.get<DailyStats>('/attendances/stats'),
      api.get<Paginated<Attendance>>('/attendances', { params: { from: today, to: today, limit: 8 } }),
    ])
      .then(([s, r]) => {
        setStats(s.data);
        setRecent(r.data.data);
      })
      .catch((err) => toast(errorMessage(err), 'error'))
      .finally(() => setLoading(false));
  }, [toast]);

  const rate = stats && stats.totalEmployees ? Math.round((stats.checkedIn / stats.totalEmployees) * 100) : 0;

  const columns: Column<Attendance>[] = [
    {
      key: 'emp', header: 'Karyawan', render: (a) => (
        <div className="person">
          <Avatar name={a.employee?.fullName ?? '?'} size={32} />
          <div><strong>{a.employee?.fullName ?? '(dihapus)'}</strong><span>{a.employee?.department ?? '—'}</span></div>
        </div>
      ),
    },
    { key: 'type', header: 'Jenis', render: (a) => <Badge tone={a.type === 'CHECK_IN' ? 'success' : 'info'}>{ATTENDANCE_LABEL[a.type]}</Badge> },
    { key: 'time', header: 'Jam', render: (a) => <span className="mono">{formatTime(a.attendedAt)} WIB</span> },
    { key: 'photo', header: 'Foto', align: 'center', width: '80px', render: (a) => <PhotoThumb src={a.photoUrl} caption={`Foto ${ATTENDANCE_LABEL[a.type].toLowerCase()} ${a.employee?.fullName ?? ''}`} /> },
  ];

  return (
    <>
      <PageHeader title="Dashboard HRD" subtitle={`Ringkasan kehadiran WFH • ${formatDate(todayISO())}`} />
      <section className="stats-grid" aria-label="Ringkasan kehadiran hari ini">
        <StatCard label="Karyawan aktif" value={stats?.totalEmployees ?? '–'} icon="users" tone="primary" />
        <StatCard label="Sudah check-in" value={stats?.checkedIn ?? '–'} icon="login" tone="success" hint={stats ? `${rate}% dari karyawan aktif` : undefined} />
        <StatCard label="Belum check-in" value={stats?.notCheckedIn ?? '–'} icon="alert" tone="warning" />
        <StatCard label="Sudah check-out" value={stats?.checkedOut ?? '–'} icon="logout" tone="info" />
      </section>

      <div className="card">
        <div className="card-head">
          <h2 className="card-title">Aktivitas absensi hari ini</h2>
          <Link to="/admin/absensi" className="link">Lihat semua →</Link>
        </div>
        <DataTable caption="Aktivitas absensi hari ini" columns={columns} rows={recent} rowKey={(a) => a.id} loading={loading} emptyTitle="Belum ada absensi hari ini" />
      </div>
    </>
  );
}
