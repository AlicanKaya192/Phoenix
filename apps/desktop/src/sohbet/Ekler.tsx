import type { YanSoru as YanSoruVerisi } from "../durum/sohbet";
import { AjanAvatari } from "../ortak/Avatar";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { useSohbetMetinleri } from "./metinler";

/*
 * Pieces the design draws that the core cannot report yet: the session's
 * goal, side questions and the sleep indicator. Only the design's sample
 * data shows them.
 */

export function HedefSatiri({ hedef }: { hedef: string }) {
  const m = useSohbetMetinleri();
  return (
    <div className="x4a-goal">
      <b>{m.hedef}</b>
      <span className="x4a-goal-metin">{hedef}</span>
      <SimgeDugmesi simge="edit" boyut={14} etiket={m.hedefiDuzenle} />
    </div>
  );
}

export function YanSoru({ yanSoru }: { yanSoru: YanSoruVerisi }) {
  const m = useSohbetMetinleri();
  return (
    <div className="x4a-side">
      <div className="x4a-sh">
        <span className="tag">{m.yanSoru}</span>
        <span className="faint">{m.yanSoruAciklama}</span>
      </div>
      <div className="x4a-sq">{yanSoru.soru}</div>
      <div className="x4a-sa">
        <AjanAvatari tur={yanSoru.ajan} boyut={18} halka="var(--bg)" />
        <span>{yanSoru.cevap}</span>
      </div>
    </div>
  );
}

export function UykuGostergesi() {
  const m = useSohbetMetinleri();
  return (
    <span className="x4a-awake">
      <Simge ad="cup" boyut={14} />
      <span>{m.uykuEngelleniyor}</span>
      <span className="faint">{m.uykuAciklama}</span>
    </span>
  );
}
