import { initials } from '../lib/format';

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  // warna latar stabil berdasarkan nama
  const hue = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.38, background: `hsl(${hue} 45% 88%)`, color: `hsl(${hue} 50% 28%)` }}>
      {initials(name)}
    </span>
  );
}
