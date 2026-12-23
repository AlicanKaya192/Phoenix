import type { ReactNode } from "react";
import { IkincilDugme } from "../ortak/Dugme";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { useProjesizMetinleri } from "./metinler";
import "../sohbet/sohbet.css";
import "./projesiz.css";

/** The folder of the next session without a project, as the core gave it. */
export type GeciciKlasor =
  { durum: "hazirlaniyor" } | { durum: "hazir"; yol: string } | { durum: "olmadi" };

interface ProjesizKutusuProps {
  klasor: GeciciKlasor;
  /** The project the session could start in instead; `null` when none is chosen. */
  proje: string | null;
  /** The chosen agent cannot be kept in the folder, so no session starts. */
  /** The chosen agent's name when it cannot work without a project. */
  ajanOlmaz: string | null;
  /** Leaves for the project, or for the folder dialog when there is none. */
  onProjede: () => void;
  onYenidenDene: () => void;
}

/** Where the next session works when it has no project, and what that means. */
export function ProjesizKutusu({
  klasor,
  proje,
  ajanOlmaz,
  onProjede,
  onYenidenDene,
}: ProjesizKutusuProps) {
  const m = useProjesizMetinleri();
  const { klasorSec } = useSohbetMetinleri();
  return (
    <section className="prj" aria-label={m.projesizOturum}>
      <div className="x4a-proj">
        <span className="dev">
          <Simge ad="folder" boyut={18} />
        </span>
        <div className="pcol prj-yer">
          <b>{m.projesizOturum}</b>
          {klasor.durum === "hazir" ? (
            <span className="mono">{klasor.yol}</span>
          ) : (
            <span role={klasor.durum === "olmadi" ? "alert" : undefined}>
              {klasor.durum === "olmadi" ? m.hazirlanamadi : m.hazirlaniyor}
            </span>
          )}
        </div>
        {klasor.durum === "olmadi" && (
          <IkincilDugme simge="yenile" onClick={onYenidenDene}>
            {m.yenidenDene}
          </IkincilDugme>
        )}
        <fieldset className="seg" aria-label={m.yer}>
          <button type="button" className="on" aria-pressed="true">
            {m.projesiz}
          </button>
          <button type="button" className="prj-proje" aria-pressed="false" onClick={onProjede}>
            <span>{proje ?? klasorSec}</span>
          </button>
        </fieldset>
      </div>
      <Satir simge="lock">{m.sinir}</Satir>
      <Satir simge="term">{m.kabuk}</Satir>
      <Satir simge="info">{m.silinmez}</Satir>
      {ajanOlmaz !== null && (
        <div className="note2" role="alert">
          <Simge ad="alert" boyut={14} renk="var(--warn)" />
          {m.ajanOlmaz(ajanOlmaz)}
        </div>
      )}
    </section>
  );
}

function Satir({ simge, children }: { simge: SimgeAdi; children: ReactNode }) {
  return (
    <div className="prj-satir">
      <Simge ad={simge} boyut={14} />
      <span>{children}</span>
    </div>
  );
}

/** Under the project's row on the new session's page: the way to work without one. */
export function ProjesizGirisi({ onBasla }: { onBasla: () => void }) {
  const m = useProjesizMetinleri();
  return (
    <div className="x4a-proj">
      <span className="dev">
        <Simge ad="chat" boyut={18} />
      </span>
      <div className="pcol prj-aciklama">
        <b>{m.projesizOturum}</b>
        <span>{m.aciklama}</span>
      </div>
      <span className="sp" />
      <IkincilDugme onClick={onBasla}>{m.basla}</IkincilDugme>
    </div>
  );
}
