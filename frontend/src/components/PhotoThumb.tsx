import { useState } from 'react';
import { Modal } from './Modal';

/** Thumbnail foto bukti yang bisa diklik untuk memperbesar. */
export function PhotoThumb({ src, caption }: { src: string; caption?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="photo-thumb" onClick={() => setOpen(true)} title="Lihat foto">
        <img src={src} alt={caption ?? 'Foto bukti WFH'} loading="lazy" />
      </button>
      <Modal open={open} title={caption ?? 'Foto bukti WFH'} onClose={() => setOpen(false)} size="lg">
        <img src={src} alt={caption ?? 'Foto bukti WFH'} className="photo-full" />
      </Modal>
    </>
  );
}
