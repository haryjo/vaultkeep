/**
 * Gauge — jauge circulaire (SVG) pour le score de santé et le décompte TOTP.
 */
export function Gauge({
  value,
  max = 100,
  size = 96,
  stroke = 8,
  label,
  sublabel,
  color = "var(--accent)",
}: {
  value: number;
  max?: number;
  size?: number;
  stroke?: number;
  label?: string;
  sublabel?: string;
  color?: string;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.max(0, Math.min(1, value / max));
  const offset = circumference * (1 - progress);

  return (
    <div
      className="relative grid place-items-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--border)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 0.6s cubic-bezier(0.16,1,0.3,1)" }}
        />
      </svg>
      {(label || sublabel) && (
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            {label && (
              <div className="font-display text-xl font-semibold leading-none text-[var(--text)]">
                {label}
              </div>
            )}
            {sublabel && (
              <div className="mt-0.5 text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                {sublabel}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
