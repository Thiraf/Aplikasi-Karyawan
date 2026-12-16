import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Button } from './Button';
import { Icon } from './Icon';
import { formatDate, formatTime } from '../lib/format';

const MAX_MB = 5;
const ACCEPT = ['image/jpeg', 'image/png', 'image/webp'];

interface Props {
  value: File | null;
  onChange: (file: File | null) => void;
  /** Teks watermark tambahan (mis. nama karyawan) pada foto dari kamera. */
  watermark?: string;
  disabled?: boolean;
  /** Langsung minta akses kamera saat komponen tampil (mis. saat dibuka di dalam modal). */
  autoStart?: boolean;
}

/**
 * Ambil foto bukti WFH: langsung dari kamera (dengan watermark tanggal & jam)
 * atau unggah file gambar.
 */
export function PhotoCapture({ value, onChange, watermark, disabled, autoStart }: Props) {
  const [mode, setMode] = useState<'camera' | 'upload'>('camera');
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const uid = useId();
  const panelId = `${uid}-panel`;

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStreaming(false);
  }, []);

  // aliveRef: bila komponen ditutup saat izin kamera masih ditanyakan, stream yang
  // terlambat datang langsung dimatikan agar lampu kamera tidak tetap menyala.
  const aliveRef = useRef(true);
  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      stopCamera();
    };
  }, [stopCamera]);

  useEffect(() => {
    if (!value) return setPreview(null);
    const url = URL.createObjectURL(value);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [value]);

  const startCamera = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Browser tidak mendukung kamera. Silakan gunakan opsi unggah foto.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      if (!aliveRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = stream;
      setStreaming(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          // play() ditolak bila video keburu dilepas (mis. modal ditutup) — aman diabaikan
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      if (aliveRef.current) setError('Tidak dapat mengakses kamera. Izinkan akses kamera atau gunakan opsi unggah foto.');
    }
  };

  useEffect(() => {
    if (autoStart && !value) void startCamera();
    // hanya sekali saat tampil
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const capture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d')!;
    // cermin horizontal agar sesuai dengan yang dilihat pengguna
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    // watermark tanggal & jam sebagai bukti
    const now = new Date();
    const bar = Math.round(canvas.height * 0.13);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, canvas.height - bar, canvas.width, bar);
    ctx.fillStyle = '#fff';
    const fs = Math.round(bar * 0.32);
    ctx.font = `600 ${fs}px "Open Sans Variable", sans-serif`;
    ctx.fillText(`${formatDate(now)} • ${formatTime(now, true)} WIB`, fs, canvas.height - bar + fs * 1.25);
    ctx.font = `400 ${Math.round(fs * 0.85)}px "Open Sans Variable", sans-serif`;
    ctx.fillText(`WFH · Dexa Group${watermark ? ` • ${watermark}` : ''}`, fs, canvas.height - bar + fs * 2.45);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        onChange(new File([blob], `wfh-${now.getTime()}.jpg`, { type: 'image/jpeg' }));
        stopCamera();
      },
      'image/jpeg',
      0.85,
    );
  };

  const onFile = (file?: File) => {
    setError(null);
    if (!file) return;
    if (!ACCEPT.includes(file.type)) return setError('Format foto harus JPG, PNG, atau WEBP');
    if (file.size > MAX_MB * 1024 * 1024) return setError(`Ukuran foto maksimal ${MAX_MB} MB`);
    onChange(file);
  };

  const switchMode = (m: 'camera' | 'upload') => {
    stopCamera();
    setError(null);
    setMode(m);
  };

  return (
    <div className="photo-capture">
      <div className="segmented" role="tablist" aria-label="Cara mengambil foto bukti">
        <button type="button" role="tab" id={`${uid}-tab-camera`} aria-controls={panelId} aria-selected={mode === 'camera'} className={mode === 'camera' ? 'active' : ''} onClick={() => switchMode('camera')} disabled={disabled}>
          <Icon name="camera" size={16} /> Kamera
        </button>
        <button type="button" role="tab" id={`${uid}-tab-upload`} aria-controls={panelId} aria-selected={mode === 'upload'} className={mode === 'upload' ? 'active' : ''} onClick={() => switchMode('upload')} disabled={disabled}>
          <Icon name="upload" size={16} /> Unggah File
        </button>
      </div>

      <div className="photo-stage" id={panelId} role="tabpanel" aria-labelledby={`${uid}-tab-${mode}`}>
        {preview ? (
          <img src={preview} alt="Pratinjau foto bukti yang akan dikirim" className="photo-preview" />
        ) : streaming ? (
          <video ref={videoRef} className="photo-video" playsInline muted aria-label="Pratinjau kamera langsung" />
        ) : mode === 'camera' ? (
          <div className="photo-placeholder">
            <Icon name="camera" size={36} />
            <p>Ambil swafoto di tempat kerja Anda sebagai bukti WFH.<br /><span className="muted small">Browser akan meminta izin akses kamera.</span></p>
            <Button type="button" variant="secondary" icon="camera" onClick={startCamera} disabled={disabled}>Aktifkan Kamera</Button>
          </div>
        ) : (
          <div
            className="photo-placeholder dropzone"
            role="button"
            tabIndex={disabled ? -1 : 0}
            aria-label="Pilih file foto dari perangkat"
            onKeyDown={(e) => {
              if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                fileRef.current?.click();
              }
            }}
            onClick={() => !disabled && fileRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (!disabled) onFile(e.dataTransfer.files[0]);
            }}
          >
            <Icon name="image" size={36} />
            <p>Klik, tekan Enter, atau seret foto ke sini</p>
            <span className="muted">JPG, PNG, WEBP • maks. {MAX_MB} MB</span>
          </div>
        )}
      </div>
      <input ref={fileRef} type="file" accept={ACCEPT.join(',')} hidden aria-hidden="true" tabIndex={-1} onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />

      {error && <p className="field-msg error" role="alert">{error}</p>}

      <div className="photo-actions">
        {preview ? (
          <Button type="button" variant="secondary" icon="refresh" onClick={() => onChange(null)} disabled={disabled}>Ambil Ulang</Button>
        ) : streaming ? (
          <>
            {/* di modal, menutup dialog sudah mematikan kamera — hindari dua tombol "Batal" */}
            {!autoStart && <Button type="button" variant="ghost" onClick={stopCamera}>Batal</Button>}
            <Button type="button" icon="camera" onClick={capture}>Ambil Foto</Button>
          </>
        ) : null}
      </div>
    </div>
  );
}
