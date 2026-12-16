import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '../components/Button';
import { TextField } from '../components/FormField';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { api, errorMessage } from '../lib/api';

const PHONE_PATTERN = /^[0-9+\-\s]{6,20}$/; // sama dengan validasi backend (UpdateProfileDto)

/**
 * Nomor telepon di halaman profil: satu-satunya data yang boleh diubah karyawan sendiri.
 * Mode lihat -> tombol "Ubah" -> form kecil (Simpan / Batal, Esc untuk batal).
 */
export function PhoneEditor({ phone }: { phone: string | null }) {
  const { refresh } = useAuth();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(phone ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const editBtnRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);

  // fokus pindah ke input saat mulai mengubah, dan kembali ke tombol "Ubah" setelah selesai
  useEffect(() => {
    if (editing) inputRef.current?.focus();
    else if (returnFocus.current) editBtnRef.current?.focus();
  }, [editing]);

  const start = () => { setValue(phone ?? ''); setError(null); setEditing(true); };
  const stop = () => { returnFocus.current = true; setEditing(false); };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (trimmed && !PHONE_PATTERN.test(trimmed)) {
      setError('Nomor telepon tidak valid. Gunakan angka, spasi, + atau - (6–20 karakter).');
      inputRef.current?.focus();
      return;
    }
    if (trimmed === (phone ?? '')) return stop();
    setSaving(true);
    try {
      await api.patch('/me', { phone: trimmed });
      await refresh();
      toast(trimmed ? 'Nomor telepon berhasil diperbarui' : 'Nomor telepon dihapus');
      stop();
    } catch (err) {
      setError(errorMessage(err));
      inputRef.current?.focus();
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    return (
      <div className="dd-edit">
        <span>{phone || <span className="muted">—</span>}</span>
        <Button ref={editBtnRef} size="sm" variant="ghost" icon="edit" onClick={start} aria-label="Ubah nomor telepon">Ubah</Button>
      </div>
    );
  }

  return (
    <form className="phone-form" onSubmit={onSubmit} noValidate onKeyDown={(e) => e.key === 'Escape' && stop()}>
      <TextField
        ref={inputRef}
        label="Nomor telepon"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="08xxxxxxxxxx"
        value={value}
        maxLength={20}
        error={error ?? undefined}
        hint="Kosongkan untuk menghapus. Tekan Esc untuk batal."
        onChange={(e) => { setValue(e.target.value); setError(null); }}
      />
      <div className="phone-form-actions">
        <Button type="button" size="sm" variant="secondary" onClick={stop} disabled={saving}>Batal</Button>
        <Button type="submit" size="sm" loading={saving} loadingLabel="Menyimpan…">Simpan</Button>
      </div>
    </form>
  );
}
