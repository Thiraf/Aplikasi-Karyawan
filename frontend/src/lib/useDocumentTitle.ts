import { useEffect } from 'react';

const APP = 'Absensi WFH — Dexa Group';

/** Judul tab per halaman: membantu pengguna pembaca layar & banyak tab (WCAG 2.4.2). */
export function useDocumentTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} · ${APP}` : APP;
  }, [title]);
}
