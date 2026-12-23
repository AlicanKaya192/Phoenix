import { Avatar } from "../ortak/Avatar";
import { AJAN_ADLARI, AVATAR_HARFI, AVATAR_RENGI } from "../ortak/ajanlar";
import { IkincilDugme } from "../ortak/Dugme";
import { Logo } from "../ortak/Logo";
import { Simge } from "../ortak/Simge";
import type { PolitikaMetinleri } from "../politika/metinler/tr";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import { useSohbetMetinleri } from "./metinler";
import type { SohbetMetinleri } from "./metinler/tr";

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

/**
 * An agent's row from what the core reports. No terminal button: the shell
 * cannot open a terminal yet, and a button that does nothing is not drawn.
 */
export function ajanSatiri(
  rapor: AgentReport,
  m: SohbetMetinleri,
  politika: PolitikaMetinleri,
): AjanSatiri {
  const ortak = {
    harf: AVATAR_HARFI[rapor.agent],
    renk: AVATAR_RENGI[rapor.agent],
    ad: AJAN_ADLARI[rapor.agent].urun,
    terminalDugmesi: null,
  };
  const bulundu = rapor.version ? m.surumBulundu(rapor.version) : m.ajanBulundu;
  const durum = rapor.state;
  switch (durum.status) {
    case "ready":
      return { ...ortak, surum: bulundu, durum: "ok", durumMetni: m.girisYapildi };
    case "version_untested":
      return {
        ...ortak,
        surum: m.surumBulundu(durum.installed),
        durum: "ok",
        durumMetni: m.girisYapildi,
      };
    case "login_required":
      return { ...ortak, surum: bulundu, durum: "wait", durumMetni: m.girisGerekiyor };
    case "version_unsupported":
      return {
        ...ortak,
        surum: m.surumBulundu(durum.installed),
        durum: "wait",
        durumMetni: m.desteklenmiyor,
      };
    case "not_allowed":
      return { ...ortak, surum: bulundu, durum: "idle", durumMetni: politika.ajanDurumu };
    case "cli_missing":
      return { ...ortak, surum: m.kuruluDegil, durum: "idle", durumMetni: m.bulunamadi };
  }
}

interface IlkAcilisProps {
  /** The detected agents; `null` while the core has not answered. */
  ajanlar: AjanSatiri[] | null;
  onKlasorSec: () => void;
  /** Asks the core again which agents are installed and signed in. */
  onYenidenTara?: () => void;
}

export function IlkAcilis({ ajanlar, onKlasorSec, onYenidenTara }: IlkAcilisProps) {
  const m = useSohbetMetinleri();
  return (
    <>
      <Tanitim />
      {ajanlar && (
        <section className="sgrp" aria-label={m.bagliAjanlar}>
          <h3>
            {m.bagliAjanlar}
            <span className="sp" />
            <button type="button" className="lnk" onClick={onYenidenTara}>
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
      <GirisNotu />
      <ProjeKlasoru cesit="birincil" onKlasorSec={onKlasorSec} />
    </>
  );
}

/** What Phoenix is, for someone who opens it for the first time. */
export function Tanitim() {
  const m = useSohbetMetinleri();
  return (
    <div className="x4a-hello">
      <Logo size={44} />
      <p>{m.tanitim}</p>
    </div>
  );
}

/** That Phoenix never sees the sign-in, next to anything that asks for one. */
export function GirisNotu() {
  const m = useSohbetMetinleri();
  return (
    <div className="note2">
      <Simge ad="lock" boyut={14} />
      {m.girisNotu}
    </div>
  );
}

interface ProjeKlasoruProps {
  /** The main button of the page, unless an agent has to be connected first. */
  cesit?: "normal" | "birincil";
  onKlasorSec: () => void;
}

export function ProjeKlasoru({ cesit, onKlasorSec }: ProjeKlasoruProps) {
  const m = useSohbetMetinleri();
  return (
    <div className="x4a-proj">
      <span className="dev">
        <Simge ad="folder" boyut={18} />
      </span>
      <div className="pcol">
        <b>{m.projeKlasoru}</b>
        <span>{m.projeAciklama}</span>
      </div>
      <span className="sp" />
      <IkincilDugme simge="folder" cesit={cesit} onClick={onKlasorSec}>
        {m.klasorSec}
      </IkincilDugme>
    </div>
  );
}
