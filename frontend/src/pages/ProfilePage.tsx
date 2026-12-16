import { useState, type FormEvent, type ReactNode } from 'react';
import { Avatar } from '../components/Avatar';
import { RoleBadge } from '../components/RoleBadge';
import { Button } from '../components/Button';
import { PasswordField } from '../components/PasswordField';
import { Icon } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { authClient, authErrorMessage } from '../lib/auth-client';
import { formatDate } from '../lib/format';
import { isStrongPassword, PASSWORD_HINT } from '../lib/password';
import { useDocumentTitle } from '../lib/useDocumentTitle';
import { PhoneEditor } from './PhoneEditor';

export function ProfilePage() {
  useDocumentTitle('Profil Saya');
  const { user } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isStrongPassword(form.next)) return setError(PASSWORD_HINT);
    if (form.next === form.current) return setError('Password baru harus berbeda dari password lama');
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
  const rows: [string, ReactNode][] = [
    ['NIK', u.employeeCode],
    ['Email', u.email],
    ['Telepon', <PhoneEditor phone={u.phone} />],
    ['Departemen', u.department],
    ['Jabatan', u.position],
    ['Tanggal bergabung', u.joinDate ? formatDate(u.joinDate, 'short') : null],
  ];

  return (
    <>
      <PageHeader title="Profil Saya" subtitle="Nomor telepon dapat Anda ubah sendiri. Data lainnya dikelola oleh HRD." />
      <div className="profile-grid">
        <div className="card">
          <div className="profile-head">
            <Avatar name={u.fullName} size={64} />
            <div>
              <h2 className="profile-name">{u.fullName}</h2>
              <RoleBadge role={u.role} />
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

        <form className="card stack" onSubmit={onSubmit} noValidate aria-label="Ganti password">
          <h2 className="card-title"><Icon name="key" /> Ganti Password</h2>
          <p className="muted small">Setelah password diganti, sesi login di perangkat lain akan otomatis diakhiri.</p>
          <PasswordField label="Password lama" autoComplete="current-password" value={form.current} onChange={(v) => setForm({ ...form, current: v })} required />
          <PasswordField label="Password baru" autoComplete="new-password" value={form.next} onChange={(v) => setForm({ ...form, next: v })} required showRules />
          <PasswordField
            label="Ulangi password baru"
            autoComplete="new-password"
            value={form.confirm}
            onChange={(v) => setForm({ ...form, confirm: v })}
            required
            error={form.confirm && form.confirm !== form.next ? 'Password tidak sama' : undefined}
          />
          {error && <div className="alert alert-error" role="alert"><Icon name="alert" size={18} /> {error}</div>}
          <Button type="submit" loading={saving} loadingLabel="Menyimpan password…" disabled={!form.current || !form.next || !form.confirm}>Simpan Password</Button>
        </form>
      </div>
    </>
  );
}
