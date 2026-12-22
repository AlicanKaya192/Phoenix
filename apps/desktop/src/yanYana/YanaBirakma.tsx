import { useEffect, useRef } from "react";
import { birlestir } from "../dil/dil";
import { AjanAvatari } from "../ortak/Avatar";
import type { AvatarTuru } from "../ortak/ajanlar";
import { Simge } from "../ortak/Simge";
import { useYanYanaMetinleri } from "./metinler";
import type { OturumHali } from "./oturumHali";
import { BolmeNo, HalSimgesi } from "./parcalar";
import "./yanYana.css";

interface YanaBirakmaProps {
  /** The dragged session's title. */
  baslik: string;
  /** Whether a session is open, and so stays on the left. */
  acikOturumVar: boolean;
}

/** Over the only pane while a session is dragged: the right half takes it (v6e.py `gecis`). */
export function YanaBirakma({ baslik, acikOturumVar }: YanaBirakmaProps) {
  const m = useYanYanaMetinleri();
  return (
    <div className="yy-yan">
      <div className="yy-kalan">
        {acikOturumVar && (
          <span className="yy-etiket">
            <BolmeNo no={1} />
            {m.acikKalir}
          </span>
        )}
      </div>
      <div className="yy-birak" data-birakma="yan">
        <Simge ad="bolme2" boyut={34} kalinlik={1.6} />
        <b>{m.birak}</b>
        <span>{birlestir(m.birakSonuc(baslik, (ad) => <b>{ad}</b>))}</span>
        <span className="yy-birak-not">{m.birakNotu}</span>
      </div>
    </div>
  );
}

interface TasinanOturumProps {
  baslik: string;
  hal: OturumHali | null;
  ajanlar: AvatarTuru[];
  x: number;
  y: number;
}

/** The dragged session's row, under the pointer. */
export function TasinanOturum({ baslik, hal, ajanlar, x, y }: TasinanOturumProps) {
  const kutu = useRef<HTMLDivElement>(null);
  // Moved here rather than by state: a new position must not draw every pane again.
  useEffect(() => {
    const tasi = (olay: PointerEvent) => {
      if (kutu.current) {
        kutu.current.style.left = `${olay.clientX}px`;
        kutu.current.style.top = `${olay.clientY}px`;
      }
    };
    window.addEventListener("pointermove", tasi);
    return () => window.removeEventListener("pointermove", tasi);
  }, []);
  return (
    <div ref={kutu} className="yy-tasinan" style={{ left: x, top: y }} aria-hidden="true">
      {hal && <HalSimgesi hal={hal} />}
      <span className="stitle">{baslik}</span>
      <span className="stack">
        {ajanlar.map((ajan) => (
          <AjanAvatari key={ajan} tur={ajan} boyut={18} halka="var(--surface)" />
        ))}
      </span>
    </div>
  );
}
