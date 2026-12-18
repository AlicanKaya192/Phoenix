interface HalkaProps {
  /** How much of the ring is filled, 0 to 100. */
  yuzde: number;
  boyut?: number;
  renk?: string;
  iz?: string;
  kalinlik?: number;
}

/** A progress ring, as the design draws the context share. */
export function Halka({
  yuzde,
  boyut = 18,
  renk = "var(--accent)",
  iz = "var(--line)",
  kalinlik = 2.6,
}: HalkaProps) {
  const yaricap = (boyut - kalinlik) / 2;
  const cevre = 2 * Math.PI * yaricap;
  const merkez = boyut / 2;
  const dolu = Math.min(Math.max(yuzde, 0), 100);
  return (
    <svg width={boyut} height={boyut} viewBox={`0 0 ${boyut} ${boyut}`} aria-hidden="true">
      <circle cx={merkez} cy={merkez} r={yaricap} fill="none" stroke={iz} strokeWidth={kalinlik} />
      <circle
        cx={merkez}
        cy={merkez}
        r={yaricap}
        fill="none"
        stroke={renk}
        strokeWidth={kalinlik}
        strokeDasharray={`${((cevre * dolu) / 100).toFixed(1)} ${cevre.toFixed(1)}`}
        strokeLinecap="round"
        transform={`rotate(-90 ${merkez} ${merkez})`}
      />
    </svg>
  );
}
