import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { Button } from '../components/Button';
import { TextField } from '../components/FormField';
import { Icon } from '../components/Icon';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/absen'} replace />;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const profile = await login(email.trim(), password);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from ?? (profile.role === 'ADMIN' ? '/admin' : '/absen'), { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <section className="login-hero">
        <div className="brand">
          <span className="brand-mark"><Icon name="check" size={18} /></span>
          <span className="brand-name">Absensi WFH</span>
        </div>
        <div className="login-hero-copy">
          <h1>Kerja dari rumah,<br />tetap tercatat rapi.</h1>
          <p>Catat kehadiran harian cukup dengan swafoto. Tanggal dan jam direkam otomatis oleh server.</p>
          <ul className="login-points">
            <li><Icon name="camera" size={18} /> Bukti foto langsung dari kamera</li>
            <li><Icon name="clock" size={18} /> Check-in &amp; check-out dengan waktu server</li>
            <li><Icon name="users" size={18} /> Pemantauan kehadiran oleh HRD</li>
          </ul>
        </div>
        <span className="login-foot">© {new Date().getFullYear()} Aplikasi Absensi WFH Karyawan</span>
      </section>

      <section className="login-panel">
        <form className="login-card" onSubmit={onSubmit} noValidate>
          <h2>Masuk</h2>
          <p className="muted">Gunakan email dan password yang diberikan oleh HRD.</p>

          {error && (
            <div className="alert alert-error" role="alert">
              <Icon name="alert" size={18} /> {error}
            </div>
          )}

          <TextField
            label="Email"
            type="email"
            autoComplete="username"
            placeholder="nama@perusahaan.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoFocus
          />
          <div className="password-field">
            <TextField
              label="Password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button type="button" className="password-toggle" onClick={() => setShowPassword((v) => !v)}>
              {showPassword ? 'Sembunyikan' : 'Tampilkan'}
            </button>
          </div>

          <Button type="submit" size="lg" block loading={loading} disabled={!email || !password} icon="login">
            Masuk
          </Button>
        </form>
      </section>
    </div>
  );
}
