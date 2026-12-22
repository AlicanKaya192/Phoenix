import { Simge, type SimgeAdi } from "../ortak/Simge";
import { useYanYanaMetinleri } from "./metinler";
import type { OturumHali } from "./oturumHali";

interface BolmeNoProps {
  no: number;
  /** The pane the user writes in is filled with the accent. */
  odakta?: boolean;
  /** The sidebar's smaller one. */
  mini?: boolean;
  /** Read out where nothing around it says which pane this is. */
  etiket?: string;
}

export function BolmeNo({ no, odakta = false, mini = false, etiket }: BolmeNoProps) {
  const sinif = ["yy-no", odakta && "yy-kor", mini && "yy-mini"].filter(Boolean).join(" ");
  return etiket ? (
    <span className={sinif} role="img" aria-label={etiket}>
      {no}
    </span>
  ) : (
    <span className={sinif} aria-hidden="true">
      {no}
    </span>
  );
}

const HAL_SIMGESI: Partial<Record<OturumHali, SimgeAdi>> = {
  onay: "shield",
  sira: "saat",
  askida: "pause",
  bitti: "check",
};

export function HalSimgesi({ hal }: { hal: OturumHali }) {
  const simge = HAL_SIMGESI[hal];
  if (simge) {
    return <Simge ad={simge} boyut={13} kalinlik={2} />;
  }
  return <span className={hal === "calisiyor" ? "pulse" : "yy-halka"} />;
}

/** What the session does, as a pane's header shows it. */
export function HalRozeti({ hal }: { hal: OturumHali }) {
  const m = useYanYanaMetinleri();
  return (
    <span className={`yy-hal yy-hal-${hal}`}>
      <HalSimgesi hal={hal} />
      <span>{m.haller[hal]}</span>
    </span>
  );
}

export function Tus({ children }: { children: string }) {
  return <span className="yy-tus">{children}</span>;
}
