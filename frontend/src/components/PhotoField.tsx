import { useEffect, useId, useRef, useState } from 'react';
import { Button } from './Button';
import { Icon } from './Icon';
import { Modal } from './Modal';
import { PhotoCapture } from './PhotoCapture';

interface Props {
  value: File | null;
  onChange: (file: File | null) => void;
  /** Teks watermark (mis. nama karyawan) pada foto dari kamera. */
  watermark?: string;
  disabled?: boolean;
  /** Pesan error validasi dari form induk. */
  error?: string | null;
}

/**
 * Kolom foto bukti WFH yang ringkas: kamera / unggah file dibuka di modal,
 * lalu pratinjau kecil ditampilkan di form. Membuat halaman absen muat dalam satu layar.
 */
export function PhotoField({ value, onChange, watermark, disabled, error }: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const labelId = useId();
  const errorId = useId();

  useEffect(() => {
    if (!value) return setPreview(null);
    const url = URL.createObjectURL(value);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [value]);

  // Tombol pemicu berganti (slot <-> "Ganti Foto"), jadi fokus dipindahkan manual
  // ke tombol yang tampil setelah modal ditutup / foto dihapus (WCAG 2.4.3).
  const slotRef = useRef<HTMLButtonElement>(null);
  const changeRef = useRef<HTMLButtonElement>(null);
  const pendingFocus = useRef(false);
  useEffect(() => {
    if (open || !pendingFocus.current) return;
    pendingFocus.current = false;
    (value ? changeRef.current : slotRef.current)?.focus();
  }, [open, value]);

  const openPicker = () => {
    setDraft(null);
    setOpen(true);
  };
  const closePicker = () => {
    pendingFocus.current = true;
    setOpen(false);
  };
  const confirmPhoto = () => {
    if (!draft) return;
    onChange(draft);
    closePicker();
  };
  const removePhoto = () => {
    pendingFocus.current = true;
    onChange(null);
  };

  return (
    <div className="photo-field">
      <p className="field-label" id={labelId}>Foto bukti <span className="req" aria-hidden="true">*</span></p>

      {value ? (
        <div className="photo-picked" role="group" aria-labelledby={labelId}>
          <img src={preview ?? undefined} alt="Pratinjau foto bukti yang akan dikirim" />
          <div className="photo-picked-info">
            <p className="photo-picked-title"><Icon name="check" size={16} /> Foto siap dikirim</p>
            <p className="muted small">Pastikan wajah dan tempat kerja terlihat jelas.</p>
            <div className="photo-picked-actions">
              <Button ref={changeRef} type="button" size="sm" variant="secondary" icon="refresh" onClick={openPicker} disabled={disabled}>Ganti Foto</Button>
              <Button type="button" size="sm" variant="ghost" icon="trash" onClick={removePhoto} disabled={disabled}>Hapus</Button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          ref={slotRef}
          className={`photo-slot${error ? ' invalid' : ''}`}
          onClick={openPicker}
          disabled={disabled}
          aria-describedby={error ? errorId : undefined}
        >
          <span className="photo-slot-icon"><Icon name="camera" size={22} /></span>
          <span>
            <strong>Ambil atau unggah foto</strong>
            <span className="muted small">Swafoto dari kamera, atau file JPG/PNG/WEBP maks. 5 MB</span>
          </span>
        </button>
      )}
      {error && <p className="field-msg error" id={errorId} role="alert"><Icon name="alert" size={14} /> {error}</p>}

      <Modal
        open={open}
        title="Foto Bukti WFH"
        onClose={closePicker}
        footer={
          <>
            <Button type="button" variant="secondary" onClick={closePicker}>Batal</Button>
            <Button type="button" icon="check" onClick={confirmPhoto} disabled={!draft}>Gunakan Foto</Button>
          </>
        }
      >
        <PhotoCapture value={draft} onChange={setDraft} watermark={watermark} autoStart />
      </Modal>
    </div>
  );
}
