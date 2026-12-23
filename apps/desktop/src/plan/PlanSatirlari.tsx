import { useContext } from "react";
import { useZaman } from "../devir/baglam";
import type { PlanOnayi } from "../durum/sohbet";
import { Simge } from "../ortak/Simge";
import { aracHedefi, goreliYol, KlasorBaglami } from "../sohbet/arac";
import { usePlanMetinleri } from "./metinler";
import type { BitenAdim, Onaysiz } from "./planDurumu";
import "./plan.css";

/** Where the user approved a plan. */
export function OnayAyraci({ onay }: { onay: PlanOnayi }) {
  const m = usePlanMetinleri();
  const zaman = useZaman();
  return (
    <div className="handoff">
      <span className="hl" />
      <Simge ad="check" boyut={14} kalinlik={2.4} renk="var(--ok)" />
      <span>{m.onayAyraci(onay.adim)}</span>
      <span className="faint">{zaman(new Date(onay.anMs))}</span>
      <span className="hl" />
    </div>
  );
}

/** A call that no approved plan covers; it never ran. */
export function OnaysizSatiri({ onaysiz }: { onaysiz: Onaysiz }) {
  const m = usePlanMetinleri();
  const klasor = useContext(KlasorBaglami);
  const hedef = aracHedefi(onaysiz.arac, onaysiz.girdi);
  const yer = goreliYol(hedef, klasor);
  return (
    <div className="tline pln-satir">
      <Simge ad="lock" boyut={14} />
      <span className="mono pln-hedef" title={hedef}>
        {onaysiz.adim === null ? yer : `${m.adim(onaysiz.adim)} · ${yer}`}
      </span>
      <OnaysizRozeti />
    </div>
  );
}

export function OnaysizRozeti() {
  return <span className="x4a-flag pln-rozet">{usePlanMetinleri().onaysiz}</span>;
}

export function BitenAdimSatiri({ biten }: { biten: BitenAdim }) {
  const m = usePlanMetinleri();
  return (
    <div className="tline pln-satir">
      <Simge ad="check" boyut={14} kalinlik={2.4} renk="var(--ok)" />
      <span className="pln-biten">{m.adimBitti(biten.adim)}</span>
      <span className="pln-hedef" title={biten.metin}>
        {biten.metin}
      </span>
    </div>
  );
}
