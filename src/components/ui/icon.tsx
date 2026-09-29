import type { LucideIcon } from 'lucide-react';

/** §1.6: lucide at a 1.5 stroke, 16/20/24 px, `currentColor`, hidden unless it stands alone. */
export function Icon({
  icon: Glyph,
  size = 20,
  label,
  className,
}: {
  icon: LucideIcon;
  size?: 16 | 20 | 24;
  /** Only for an icon that carries meaning on its own; beside a text label, leave it out. */
  label?: string;
  className?: string;
}) {
  return (
    <Glyph
      size={size}
      strokeWidth={1.5}
      absoluteStrokeWidth
      className={className}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? 'img' : undefined}
      focusable="false"
    />
  );
}
