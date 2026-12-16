import { useRef, useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { BrandLogo } from '../components/BrandLogo';
import { isAdminRole } from '../lib/access';
import { Button } from '../components/Button';
import { TextField } from '../components/FormField';
import { Icon } from '../components/Icon';
import { PasswordField } from '../components/PasswordField';
import { useAuth } from '../context/AuthContext';
import { useDocumentTitle } from '../lib/useDocumentTitle';

export function LoginPage() {
  useDocumentTitle('Masuk');
  const { user, login, endReason } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);

  if (user) return <Navigate to={isAdminRole(user.role) ? '/admin' : '/absen'} replace />;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const v: typeof errors = {};
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) v.email = 'Masukkan alamat email yang valid, contoh: nama@dexagroup.com';
    if (!password) v.password = 'Password wajib diisi';
    setErrors(v);
    if (v.email) return emailRef.current?.focus();
    if (v.password) return document.getElementById('login-password')?.querySelector('input')?.focus();

    setError(null);
    setLoading(true);
    try {
      const profile = await login(email.trim(), password);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from ?? (isAdminRole(profile.role) ? '/admin' : '/absen'), { replace: true });
    } catch (err) {
      setError((err as Error).message);
      setPassword('');
    } finally {
      setLoading(false);
    }
  };

  const notice = error ?? endReason;

  return (
    <div className="login-page">
      <section className="login-hero" aria-hidden="true">
        <BrandLogo height={34} />
        <div className="login-hero-copy">
          <p className="eyebrow">Portal Karyawan</p>
          <h1>Absensi WFH<br />Dexa Group</h1>
          <p>Catat kehadiran kerja dari rumah dengan swafoto. Tanggal dan jam direkam otomatis oleh server.</p>
          <ul className="login-points">
            <li><Icon name="camera" size={18} /> Bukti foto langsung dari kamera</li>
            <li><Icon name="clock" size={18} /> Check-in &amp; check-out dengan waktu server</li>
            <li><Icon name="shield" size={18} /> Data pribadi terlindungi &amp; hanya diakses HRD</li>
          </ul>
        </div>
        <span className="login-foot">© {new Date().getFullYear()} Dexa Group · Aplikasi internal</span>
      </section>

      <main className="login-panel" id="main-content">
        <div className="login-mobile-brand"><BrandLogo height={26} /></div>
        <form className="login-card" onSubmit={onSubmit} noValidate aria-labelledby="login-title" aria-describedby="login-desc">
          <div>
            <h1 id="login-title" className="login-title">Masuk ke akun Anda</h1>
            <p id="login-desc" className="muted">Gunakan email kantor dan password yang diberikan oleh HRD.</p>
          </div>

          {notice && (
            <div className={`alert ${error ? 'alert-error' : 'alert-info'}`} role="alert">
              <Icon name={error ? 'alert' : 'info'} size={18} /> {notice}
            </div>
          )}

          <TextField
            ref={emailRef}
            label="Email kantor"
            type="email"
            inputMode="email"
            autoComplete="username"
            placeholder="nama@dexagroup.com"
            value={email}
            error={errors.email}
            onChange={(e) => { setEmail(e.target.value); setErrors((x) => ({ ...x, email: undefined })); }}
            required
            autoFocus
            maxLength={100}
          />
          <div id="login-password">
            <PasswordField
              label="Password"
              autoComplete="current-password"
              value={password}
              error={errors.password}
              onChange={(v) => { setPassword(v); setErrors((x) => ({ ...x, password: undefined })); }}
              required
            />
          </div>

          <Button type="submit" size="lg" block loading={loading} loadingLabel="Sedang masuk…" icon="login">
            Masuk
          </Button>
          <p className="muted small center">Lupa password? Hubungi tim HRD untuk mereset akun Anda.</p>
        </form>
      </main>
    </div>
  );
}
