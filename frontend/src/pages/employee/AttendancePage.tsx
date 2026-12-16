import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { TextAreaField } from '../../components/FormField';
import { Icon } from '../../components/Icon';
import { LiveClock } from '../../components/LiveClock';
import { PageHeader } from '../../components/PageHeader';
import { PhotoField } from '../../components/PhotoField';
import { PhotoThumb } from '../../components/PhotoThumb';
import { PageLoader } from '../../components/Spinner';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../context/AuthContext';
import { api, errorMessage } from '../../lib/api';
import { formatTime } from '../../lib/format';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import type { Attendance, AttendanceType, TodayStatus } from '../../lib/types';

function StatusTile({ label, record }: { label: string; record: Attendance | null }) {
  return (
    <div className={`status-tile ${record ? 'done' : ''}`} role="group" aria-label={`${label}: ${record ? `tercatat pukul ${formatTime(record.attendedAt)} WIB` : 'belum absen'}`}>
      <div>
        <p className="status-label">{label}</p>
        <p className="status-time">{record ? formatTime(record.attendedAt) : <span aria-label="belum ada">--:--</span>}</p>
        <p className="status-note">
          {record ? <><Icon name="check" size={14} /> {record.notes || 'Tercatat'}</> : 'Belum absen'}
        </p>
      </div>
      {record && <PhotoThumb src={record.photoUrl} caption={`Foto ${label.toLowerCase()} pukul ${formatTime(record.attendedAt)} WIB`} />}
    </div>
  );
}

export function AttendancePage() {
  useDocumentTitle('Absen Hari Ini');
  const { user } = useAuth();
  const toast = useToast();
  const [today, setToday] = useState<TodayStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [photo, setPhoto] = useState<File | null>(null);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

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
    if (!photo) return setPhotoError('Foto bukti WFH wajib diambil atau diunggah');
    setPhotoError(null);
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
          <div className="card status-card">
            <h2 className="card-title">Status Hari Ini</h2>
            <div className="status-tiles">
              <StatusTile label="Check-in" record={today?.checkIn ?? null} />
              <StatusTile label="Check-out" record={today?.checkOut ?? null} />
            </div>
          </div>
        </div>

        <div className="card attendance-form-card">
          {nextType ? (
            <form onSubmit={onSubmit} className="stack" aria-labelledby="attendance-form-title" noValidate>
              <div>
                <h2 id="attendance-form-title" className="card-title">{nextType === 'CHECK_IN' ? 'Check-in WFH' : 'Check-out WFH'}</h2>
                <p className="muted">
                  {nextType === 'CHECK_IN'
                    ? 'Ambil foto sebagai bukti Anda mulai bekerja dari rumah.'
                    : 'Ambil foto sebagai bukti Anda selesai bekerja hari ini.'}
                </p>
              </div>
              <ol className="steps" aria-label="Langkah absen">
                <li className={photo ? 'done' : 'current'}><span>1</span> Foto bukti</li>
                <li className={photo ? 'current' : ''}><span>2</span> Catatan</li>
                <li><span>3</span> Kirim absen</li>
              </ol>
              <PhotoField
                value={photo}
                onChange={(f) => {
                  setPhoto(f);
                  if (f) setPhotoError(null);
                }}
                watermark={user!.fullName}
                disabled={submitting}
                error={photoError}
              />
              <TextAreaField
                label="Catatan"
                placeholder={nextType === 'CHECK_IN' ? 'Contoh: Rencana kerja hari ini...' : 'Contoh: Ringkasan pekerjaan hari ini...'}
                maxLength={255}
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                hint={`${notes.length}/255 karakter`}
              />
              {error && <div className="alert alert-error" role="alert"><Icon name="alert" size={18} /> {error}</div>}
              <Button type="submit" size="lg" block loading={submitting} loadingLabel="Mengirim absen…" icon={nextType === 'CHECK_IN' ? 'login' : 'logout'}>
                {nextType === 'CHECK_IN' ? 'Check-in Sekarang' : 'Check-out Sekarang'}
              </Button>
              <p className="muted small center">Tanggal &amp; jam absen dicatat otomatis oleh server.</p>
            </form>
          ) : (
            <div className="done-state">
              <span className="done-icon"><Icon name="check" size={32} /></span>
              <h2>Absensi hari ini lengkap</h2>
              <p className="muted">Terima kasih! Anda sudah check-in dan check-out hari ini. Sampai jumpa besok.</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
