import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { TextAreaField } from '../../components/FormField';
import { Icon } from '../../components/Icon';
import { LiveClock } from '../../components/LiveClock';
import { PageHeader } from '../../components/PageHeader';
import { PhotoCapture } from '../../components/PhotoCapture';
import { PhotoThumb } from '../../components/PhotoThumb';
import { PageLoader } from '../../components/Spinner';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../context/AuthContext';
import { api, errorMessage } from '../../lib/api';
import { formatTime } from '../../lib/format';
import type { Attendance, AttendanceType, TodayStatus } from '../../lib/types';

function StatusTile({ label, record }: { label: string; record: Attendance | null }) {
  return (
    <div className={`status-tile ${record ? 'done' : ''}`}>
      <div>
        <p className="status-label">{label}</p>
        <p className="status-time">{record ? formatTime(record.attendedAt) : '--:--'}</p>
        <p className="status-note">{record ? (record.notes || 'Tercatat') : 'Belum absen'}</p>
      </div>
      {record && <PhotoThumb src={record.photoUrl} caption={`${label} • ${formatTime(record.attendedAt)} WIB`} />}
    </div>
  );
}

export function AttendancePage() {
  const { user } = useAuth();
  const toast = useToast();
  const [today, setToday] = useState<TodayStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [photo, setPhoto] = useState<File | null>(null);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get<TodayStatus>('/attendances/today');
      setToday(data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const nextType: AttendanceType | null = !today?.checkIn ? 'CHECK_IN' : !today.checkOut ? 'CHECK_OUT' : null;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!nextType) return;
    if (!photo) return setError('Foto bukti WFH wajib diambil atau diunggah');
    setError(null);
    setSubmitting(true);
    try {
      const form = new FormData();
      form.append('type', nextType);
      if (notes.trim()) form.append('notes', notes.trim());
      form.append('photo', photo);
      const { data } = await api.post<Attendance>('/attendances', form);
      toast(`${nextType === 'CHECK_IN' ? 'Check-in' : 'Check-out'} berhasil pukul ${formatTime(data.attendedAt)} WIB`);
      setPhoto(null);
      setNotes('');
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <PageLoader />;

  return (
    <>
      <PageHeader title={`Halo, ${user!.fullName.split(' ')[0]} 👋`} subtitle="Catat kehadiran WFH Anda hari ini." />

      <div className="attendance-grid">
        <div className="stack">
          <div className="card clock-card">
            <LiveClock />
          </div>
          <div className="card">
            <h3 className="card-title">Status Hari Ini</h3>
            <div className="status-tiles">
              <StatusTile label="Check-in" record={today?.checkIn ?? null} />
              <StatusTile label="Check-out" record={today?.checkOut ?? null} />
            </div>
          </div>
        </div>

        <div className="card">
          {nextType ? (
            <form onSubmit={onSubmit} className="stack">
              <div>
                <h3 className="card-title">{nextType === 'CHECK_IN' ? 'Check-in WFH' : 'Check-out WFH'}</h3>
                <p className="muted">
                  {nextType === 'CHECK_IN'
                    ? 'Ambil foto sebagai bukti Anda mulai bekerja dari rumah.'
                    : 'Ambil foto sebagai bukti Anda selesai bekerja hari ini.'}
                </p>
              </div>
              <PhotoCapture value={photo} onChange={setPhoto} watermark={user!.fullName} disabled={submitting} />
              <TextAreaField
                label="Catatan (opsional)"
                placeholder={nextType === 'CHECK_IN' ? 'Contoh: Rencana kerja hari ini...' : 'Contoh: Ringkasan pekerjaan hari ini...'}
                maxLength={255}
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                hint={`${notes.length}/255`}
              />
              {error && <div className="alert alert-error"><Icon name="alert" size={18} /> {error}</div>}
              <Button type="submit" size="lg" block loading={submitting} disabled={!photo} icon={nextType === 'CHECK_IN' ? 'login' : 'logout'}>
                {nextType === 'CHECK_IN' ? 'Check-in Sekarang' : 'Check-out Sekarang'}
              </Button>
              <p className="muted small center">Tanggal &amp; jam absen dicatat otomatis oleh server.</p>
            </form>
          ) : (
            <div className="done-state">
              <span className="done-icon"><Icon name="check" size={32} /></span>
              <h3>Absensi hari ini lengkap</h3>
              <p className="muted">Terima kasih! Anda sudah check-in dan check-out hari ini. Sampai jumpa besok.</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
