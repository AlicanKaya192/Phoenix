import { Simge } from "../ortak/Simge";
import { useAlintiMetinleri } from "./metinler";
import "./alinti.css";

interface AlintiEkleriProps {
  alintilar: readonly string[];
  onCikar: (alinti: string) => void;
}

/** What the message being written answers to, above its text. */
export function AlintiEkleri({ alintilar, onCikar }: AlintiEkleriProps) {
  const m = useAlintiMetinleri();
  return (
    <ul className="aln-ekler" aria-label={m.alintilar}>
      {alintilar.map((alinti) => (
        <li key={alinti}>
          <Simge ad="alinti" boyut={14} />
          <span className="aln-yazi" title={alinti}>
            {alinti}
          </span>
          <button
            type="button"
            className="aln-cikar"
            aria-label={`${m.kaldir}: ${alinti}`}
            title={m.kaldir}
            onClick={() => onCikar(alinti)}
          >
            <Simge ad="x" boyut={13} />
          </button>
        </li>
      ))}
    </ul>
  );
}
