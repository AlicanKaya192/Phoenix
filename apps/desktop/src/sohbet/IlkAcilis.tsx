import { Avatar } from "../ortak/Avatar";
import { IkincilDugme } from "../ortak/Dugme";
import { Logo } from "../ortak/Logo";
import { Simge } from "../ortak/Simge";
import { useSohbetMetinleri } from "./metinler";

/** One row of the design's agent list. */
export interface AjanSatiri {
  harf: string;
  renk: string;
  ad: string;
  surum: string;
  durum: "ok" | "wait" | "idle";
  durumMetni: string;
  /** The label of the "open a terminal to sign in" button, when the row has one. */
  terminalDugmesi: string | null;
}

interface IlkAcilisProps {
  /**
   * The detected agents. The core has no request that reports them before a
   * session starts, so only the design's sample data fills this list.
   */
  ajanlar: AjanSatiri[] | null;
  onKlasorSec: () => void;
}

export function IlkAcilis({ ajanlar, onKlasorSec }: IlkAcilisProps) {
  const m = useSohbetMetinleri();
  return (
    <>
      <div className="x4a-hello">
        <Logo size={44} />
        <p>{m.tanitim}</p>
      </div>
      {ajanlar && (
        <section className="sgrp">
          <h3>
            {m.bagliAjanlar}
            <span className="sp" />
            <button type="button" className="lnk">
              {m.yenidenTara}
            </button>
          </h3>
          <div className="sgbox">
            {ajanlar.map((ajan) => (
              <div className="acc" key={ajan.ad}>
                <Avatar harf={ajan.harf} renk={ajan.renk} boyut={34} halka="var(--surface)" />
                <div className="pcol">
                  <b>{ajan.ad}</b>
                  <span>{ajan.surum}</span>
                </div>
                <span className="sp" />
                <span className={`st st-${ajan.durum}`}>
                  <i />
                  {ajan.durumMetni}
                </span>
                {ajan.terminalDugmesi && (
                  <IkincilDugme simge="term">{ajan.terminalDugmesi}</IkincilDugme>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
      <div className="note2">
        <Simge ad="lock" boyut={14} />
        {m.girisNotu}
      </div>
      <div className="x4a-proj">
        <span className="dev">
          <Simge ad="folder" boyut={18} />
        </span>
        <div className="pcol">
          <b>{m.projeKlasoru}</b>
          <span>{m.projeAciklama}</span>
        </div>
        <span className="sp" />
        <IkincilDugme simge="folder" cesit="birincil" onClick={onKlasorSec}>
          {m.klasorSec}
        </IkincilDugme>
      </div>
    </>
  );
}
