import "./telefon.css";

interface KarekodProps {
  /** Row by row, `1` for a dark square; the core has drawn it. */
  satirlar: readonly string[];
  etiket: string;
}

/** The empty edge a camera needs around the code, in squares. */
const KENAR = 3;

export function Karekod({ satirlar, etiket }: KarekodProps) {
  const boy = satirlar.length + KENAR * 2;
  const yol = satirlar
    .flatMap((satir, y) =>
      [...satir.matchAll(/1+/g)].map(
        ({ index, 0: dizi }) => `M${index + KENAR} ${y + KENAR}h${dizi.length}v1h-${dizi.length}z`,
      ),
    )
    .join("");
  return (
    <svg className="tlf-kod" viewBox={`0 0 ${boy} ${boy}`} role="img" aria-label={etiket}>
      <path d={yol} />
    </svg>
  );
}
