import { CIZIMLER, type SecilenSimge } from "./simgeler";
import "./simge.css";

/** The user's own drawing before a chat's name. */
export function SohbetSimgesi({ simge, boyut = 14 }: { simge: SecilenSimge; boyut?: number }) {
  return (
    <svg
      className="ssimge"
      data-renk={simge.renk}
      width={boyut}
      height={boyut}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {CIZIMLER[simge.cizim].map((yol) => (
        <path key={yol} d={yol} />
      ))}
    </svg>
  );
}
