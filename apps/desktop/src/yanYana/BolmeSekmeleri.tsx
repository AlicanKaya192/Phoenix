import { useYanYanaMetinleri } from "./metinler";
import type { OturumHali } from "./oturumHali";
import { BolmeNo, HalSimgesi } from "./parcalar";

export interface BolmeSekmesi {
  kimlik: number;
  no: number;
  baslik: string;
  hal: OturumHali | null;
}

interface BolmeSekmeleriProps {
  sekmeler: BolmeSekmesi[];
  /** In the narrowest window: no caption, shorter names. */
  dar: boolean;
  onSec: (kimlik: number) => void;
}

/** The panes the window has no room for; one that waits for the user is filled in. */
export function BolmeSekmeleri({ sekmeler, dar, onSec }: BolmeSekmeleriProps) {
  const m = useYanYanaMetinleri();
  return (
    <nav className={dar ? "yy-sekmeler yy-dar" : "yy-sekmeler"} aria-label={m.sekmeler}>
      {!dar && <span className="yy-sekmede">{m.sekmede}</span>}
      {sekmeler.map(({ kimlik, no, baslik, hal }) => (
        <button
          key={kimlik}
          type="button"
          className={hal === "onay" ? "yy-sekme yy-sekme-onay" : "yy-sekme"}
          aria-label={hal ? `${m.bolme(no, baslik)} · ${m.haller[hal]}` : m.bolme(no, baslik)}
          title={baslik}
          onClick={() => onSec(kimlik)}
        >
          <BolmeNo no={no} />
          {hal && <HalSimgesi hal={hal} />}
          <span className="yy-sekme-ad">{baslik}</span>
          {hal === "onay" && <span>{m.onay}</span>}
        </button>
      ))}
    </nav>
  );
}
