export function Spinner({ size = 20, label = 'Memuat' }: { size?: number; label?: string }) {
  return (
    <span className="spinner-wrap" role="status">
      <span className="spinner" style={{ width: size, height: size }} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function PageLoader({ label = 'Memuat data…' }: { label?: string }) {
  return (
    <div className="page-loader">
      <Spinner size={28} label={label} />
      <span aria-hidden="true">{label}</span>
    </div>
  );
}
