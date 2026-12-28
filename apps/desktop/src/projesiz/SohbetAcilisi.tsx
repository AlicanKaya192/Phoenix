import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { IkincilDugme } from "../ortak/Dugme";
import { Logo } from "../ortak/Logo";
import { Simge } from "../ortak/Simge";
import { useProjesizMetinleri } from "./metinler";
import { disariOkurMu, projesizCalisirMi } from "./useProjesiz";
import "../sohbet/sohbet.css";
import "./projesiz.css";

/** The folder of the next chat, as the core gave it. */
export type GeciciKlasor =
  { durum: "hazirlaniyor" } | { durum: "hazir"; yol: string } | { durum: "olmadi" };

interface SohbetEngeliProps {
  klasor: GeciciKlasor;
  ajan: AjanTuru;
  onYenidenDene: () => void;
}

/** What keeps the next chat from starting; nothing when nothing does. */
export function SohbetEngeli({ klasor, ajan, onYenidenDene }: SohbetEngeliProps) {
  const m = useProjesizMetinleri();
  if (klasor.durum === "olmadi") {
    return (
      <div className="note2 prj-engel" role="alert">
        <Simge ad="alert" boyut={14} renk="var(--warn)" />
        <span>{m.hazirlanamadi}</span>
        <IkincilDugme simge="yenile" onClick={onYenidenDene}>
          {m.yenidenDene}
        </IkincilDugme>
      </div>
    );
  }
  return projesizCalisirMi(ajan) ? null : (
    <div className="note2" role="alert">
      <Simge ad="alert" boyut={14} renk="var(--warn)" />
      {m.ajanOlmaz(AJAN_ADLARI[ajan].ad)}
    </div>
  );
}

/** Where a new chat begins: a question over the composer, and how far the agent reaches. */
export function SohbetAcilisi(engel: SohbetEngeliProps) {
  const m = useProjesizMetinleri();
  return (
    <section className="prj-acilis" aria-label={m.yeniSohbet}>
      <Logo size={44} />
      <h1>{m.acilis}</h1>
      <p>{disariOkurMu(engel.ajan) ? m.disariOkur(AJAN_ADLARI[engel.ajan].ad) : m.acilisNotu}</p>
      <SohbetEngeli {...engel} />
    </section>
  );
}
