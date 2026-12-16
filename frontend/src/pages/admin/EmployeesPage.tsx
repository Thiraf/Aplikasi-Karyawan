import { useEffect, useState } from 'react';
import { Avatar } from '../../components/Avatar';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { DataTable, type Column } from '../../components/DataTable';
import { SelectField, TextField } from '../../components/FormField';
import { ConfirmDialog } from '../../components/Modal';
import { PageHeader } from '../../components/PageHeader';
import { Pagination } from '../../components/Pagination';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../context/AuthContext';
import { api, errorMessage } from '../../lib/api';
import type { Employee, Paginated } from '../../lib/types';
import { EmployeeFormModal } from './EmployeeFormModal';

const LIMIT = 10;

export function EmployeesPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<Paginated<Employee> | null>(null);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Employee | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // pencarian di-debounce agar tidak memanggil API di setiap ketikan
  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .get<Paginated<Employee>>('/employees', {
        params: { page, limit: LIMIT, search: debounced || undefined, isActive: status || undefined },
      })
      .then(({ data }) => !cancelled && setResult(data))
      .catch((err) => toast(errorMessage(err), 'error'))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [page, debounced, status, reload, toast]);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (e: Employee) => {
    setEditing(e);
    setFormOpen(true);
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    try {
      await api.delete(`/employees/${deleting.id}`);
      toast(`Karyawan ${deleting.fullName} telah dihapus`);
      setDeleting(null);
      setReload((r) => r + 1);
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setDeleteLoading(false);
    }
  };

  const columns: Column<Employee>[] = [
    {
      key: 'name', header: 'Karyawan', render: (e) => (
        <div className="person">
          <Avatar name={e.fullName} size={36} />
          <div><strong>{e.fullName}</strong><span>{e.email}</span></div>
        </div>
      ),
    },
    { key: 'code', header: 'NIK', render: (e) => <span className="mono">{e.employeeCode}</span> },
    { key: 'dept', header: 'Departemen / Jabatan', render: (e) => (
      <div className="two-line"><span>{e.department || '—'}</span><span className="muted">{e.position || '—'}</span></div>
    ) },
    { key: 'role', header: 'Akses', render: (e) => <Badge tone={e.role === 'ADMIN' ? 'accent' : 'neutral'}>{e.role === 'ADMIN' ? 'Admin HRD' : 'Karyawan'}</Badge> },
    { key: 'status', header: 'Status', render: (e) => <Badge tone={e.isActive ? 'success' : 'danger'}>{e.isActive ? 'Aktif' : 'Nonaktif'}</Badge> },
    {
      key: 'actions', header: '', align: 'right', width: '170px', render: (e) => (
        <div className="row-actions">
          <Button size="sm" variant="secondary" icon="edit" onClick={() => openEdit(e)}>Ubah</Button>
          <Button size="sm" variant="ghost" icon="trash" className="text-danger" onClick={() => setDeleting(e)} disabled={e.id === user!.id} title={e.id === user!.id ? 'Tidak dapat menghapus akun sendiri' : 'Hapus'} aria-label="Hapus" />
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Data Karyawan"
        subtitle="Kelola data master karyawan dan akun login mereka."
        actions={<Button icon="plus" onClick={openCreate}>Tambah Karyawan</Button>}
      />
      <div className="card">
        <div className="filters">
          <div className="search-field">
            <TextField label="Cari" type="search" placeholder="Nama, email, NIK, atau departemen" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <SelectField label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">Semua status</option>
            <option value="true">Aktif</option>
            <option value="false">Nonaktif</option>
          </SelectField>
        </div>
        <DataTable columns={columns} rows={result?.data ?? []} rowKey={(e) => e.id} loading={loading} emptyTitle="Karyawan tidak ditemukan" emptyText={debounced ? 'Coba kata kunci lain.' : 'Tambahkan karyawan pertama Anda.'} />
        {result && <Pagination {...result.meta} onChange={setPage} />}
      </div>

      <EmployeeFormModal
        open={formOpen}
        employee={editing}
        isSelf={editing?.id === user!.id}
        onClose={() => setFormOpen(false)}
        onSaved={(e, created) => {
          setFormOpen(false);
          toast(created ? `Karyawan ${e.fullName} berhasil ditambahkan` : 'Perubahan data karyawan disimpan');
          setReload((r) => r + 1);
        }}
      />

      <ConfirmDialog
        open={!!deleting}
        danger
        title="Hapus karyawan?"
        confirmLabel="Ya, hapus"
        loading={deleteLoading}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
        message={
          <>
            <p><strong>{deleting?.fullName}</strong> ({deleting?.employeeCode}) beserta akun login dan <strong>seluruh riwayat absensinya</strong> akan dihapus permanen.</p>
            <p className="muted small">Jika hanya ingin mencabut akses, ubah status karyawan menjadi Nonaktif.</p>
          </>
        }
      />
    </>
  );
}
