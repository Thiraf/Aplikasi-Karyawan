import { useState } from 'react';
import { Modal } from './Modal';

/** Thumbnail foto bukti yang bisa diklik untuk memperbesar. Foto dimuat lewat endpoint terproteksi. */
export function PhotoThumb({ src, caption = 'Foto bukti WFH' }: { src: string; caption?: string }) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <>
      <button className="photo-thumb" onClick={() => setOpen(true)} aria-label={`Perbesar foto: ${caption}`} disabled={failed}>
        {failed ? <span className="photo-missing" aria-hidden="true">—</span> : <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} />}
      </button>
      <Modal open={open} title={caption} onClose={() => setOpen(false)} size="lg">
        <img src={src} alt={caption} className="photo-full" />
      </Modal>
    </>
  );
}
