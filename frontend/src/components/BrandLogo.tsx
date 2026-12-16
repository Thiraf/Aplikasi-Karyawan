/**
 * Logo Dexa Group (wordmark putih resmi dari dexagroup.com) — dipakai di atas latar
 * gelap/merah. Disertai teks alternatif untuk pembaca layar.
 */
export function BrandLogo({ height = 28, subtitle }: { height?: number; subtitle?: string }) {
  return (
    <span className="brand-logo">
      <img src="/brand/dexa-group-logo-white.png" alt="Dexa Group" height={height} style={{ height, width: 'auto' }} />
      {subtitle && <span className="brand-sub">{subtitle}</span>}
    </span>
  );
}
