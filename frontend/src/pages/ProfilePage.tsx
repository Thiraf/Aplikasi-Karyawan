import { useState, type FormEvent } from 'react';
import { Avatar } from '../components/Avatar';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { TextField } from '../components/FormField';
import { Icon } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { authClient, authErrorMessage } from '../lib/auth-client';
import { formatDate } from '../lib/format';

export function ProfilePage() {
  const { user } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (form.next.length < 8) return setError('Password baru minimal 8 karakter');
    if (form.next !== form.confirm) return setError('Konfirmasi password tidak sama');
    setSaving(true);
    // ganti password langsung lewat Better Auth; sesi di perangkat lain ikut dicabut
    const { error: err } = await authClient.changePassword({
      currentPassword: form.current,
      newPassword: form.next,
      revokeOtherSessions: true,
    });
    setSaving(false);
    if (err) return setError(authErrorMessage(err));
    setForm({ current: '', next: '', confirm: '' });
    toast('Password berhasil diubah');
  };

  const u = user!;
  const rows: [string, string | null][] = [
    ['NIK', u.employeeCode],
    ['Email', u.email],
    ['Telepon', u.phone],
    ['Departemen', u.department],
    ['Jabatan', u.position],
    ['Tanggal bergabung', u.joinDate ? formatDate(u.joinDate, 'short') : null],
  ];

  return (
    <>
      <PageHeader title="Profil Saya" subtitle="Data karyawan dikelola oleh HRD." />
      <div className="profile-grid">
        <div className="card">
          <div className="profile-head">
            <Avatar name={u.fullName} size={64} />
            <div>
              <h3>{u.fullName}</h3>
              <Badge tone={u.role === 'ADMIN' ? 'accent' : 'neutral'}>{u.role === 'ADMIN' ? 'Admin HRD' : 'Karyawan'}</Badge>
            </div>
          </div>
          <dl className="detail-list">
            {rows.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v || <span className="muted">—</span>}</dd>
              </div>
            ))}
          </dl>
        </div>

        <form className="card stack" onSubmit={onSubmit}>
          <h3 className="card-title"><Icon name="key" /> Ganti Password</h3>
          <TextField label="Password lama" type="password" autoComplete="current-password" value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} required />
          <TextField label="Password baru" type="password" autoComplete="new-password" hint="Minimal 8 karakter" value={form.next} onChange={(e) => setForm({ ...form, next: e.target.value })} required />
          <TextField label="Konfirmasi password baru" type="password" autoComplete="new-password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} required />
          {error && <div className="alert alert-error"><Icon name="alert" size={18} /> {error}</div>}
          <Button type="submit" loading={saving} disabled={!form.current || !form.next || !form.confirm}>Simpan Password</Button>
        </form>
      </div>
    </>
  );
}
