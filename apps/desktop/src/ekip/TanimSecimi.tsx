import { useEffect, useState } from "react";
import { cabaAdi } from "../ajanSecimi/cabalar";
import { useSecimMetinleri } from "../ajanSecimi/metinler";
import { oklarlaGez, useAcilirMenu } from "../ortak/acilirMenu";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { Simge } from "../ortak/Simge";
import type { AgentDefinition } from "../protokol/uretilen/AgentDefinition";
import type { AgentStanding } from "../protokol/uretilen/AgentStanding";
import { sorulanAdi } from "../sorulanModel/sorulanModel";
import { useEkipMetinleri } from "./metinler";
import { TanimAvatari } from "./TanimAvatari";
import type { EkipCekirdegi } from "./useEkip";
import "./tanimSecimi.css";

export interface BaslatilabilirTanimlar {
  tanimlar: readonly AgentDefinition[];
  durumlar: readonly AgentStanding[];
}

const AVATAR_BOYUTU = 20;

const YOK: BaslatilabilirTanimlar = { tanimlar: [], durumlar: [] };

/** The user's agents, asked for each time `sor` turns true; none until the core has said. */
export function useTanimlar(cekirdek: EkipCekirdegi, sor: boolean): BaslatilabilirTanimlar {
  const [okunan, setOkunan] = useState(YOK);
  useEffect(() => {
    if (!sor) {
      return;
    }
    cekirdek.istek({ method: "get_agent_definitions" }).then(
      (cevap) => {
        if (cevap.type === "agent_definitions") {
          setOkunan({ tanimlar: cevap.definitions, durumlar: cevap.standings });
        }
      },
      (hata: unknown) => {
        console.error("phoenix: the user's agents could not be read", hata);
      },
    );
  }, [cekirdek, sor]);
  return okunan;
}

/** Whether the core would start `id` with `ajan`. */
export function baslarMi(
  { durumlar }: BaslatilabilirTanimlar,
  id: string,
  ajan: AjanTuru,
): boolean {
  return durumlar.some((durum) => durum.definition_id === id && durum.agents.includes(ajan));
}

interface TanimSecimiProps {
  tanimlar: BaslatilabilirTanimlar;
  /** The program the session will start with. */
  ajan: AjanTuru;
  secili: AgentDefinition | null;
  onSec: (tanim: AgentDefinition | null) => void;
}

/** Which of the user's agents a new session runs as; one that cannot run with the program says so. */
export function TanimSecimi({ tanimlar, ajan, secili, onSec }: TanimSecimiProps) {
  const m = useEkipMetinleri();
  const secim = useSecimMetinleri();
  const { acik, dugme, menu, degistir, kapat } = useAcilirMenu();
  useEffect(() => {
    if (acik) {
      menu.current?.querySelector<HTMLElement>("[aria-selected=true]")?.focus();
    }
  }, [acik, menu]);

  const sec = (tanim: AgentDefinition | null) => {
    kapat();
    onSec(tanim);
  };
  return (
    <div className="tns">
      <button
        ref={dugme}
        type="button"
        className="tns-dugme"
        aria-haspopup="listbox"
        aria-expanded={acik}
        aria-label={`${m.kimOlarak}: ${secili?.name ?? m.ajansiz}`}
        title={m.kimOlarak}
        onClick={degistir}
      >
        {secili ? (
          <TanimAvatari tanim={secili} boyut={AVATAR_BOYUTU} halka="transparent" />
        ) : (
          <Simge ad="bot" boyut={15} />
        )}
        <span>{secili?.name ?? m.ajansiz}</span>
        <Simge ad="chev" boyut={13} />
      </button>
      {acik && (
        <div
          ref={menu}
          className="acilir-kutu tns-liste"
          role="listbox"
          aria-label={m.kimOlarak}
          onKeyDown={(olay) => oklarlaGez(olay, "[role=option]:enabled")}
        >
          {[null, ...tanimlar.tanimlar].map((tanim) => {
            const calistiran = tanim?.runs_on?.agent ?? ajan;
            const olur = tanim === null || baslarMi(tanimlar, tanim.id, calistiran);
            const buMu = (tanim?.id ?? null) === (secili?.id ?? null);
            return (
              <button
                key={tanim?.id ?? ""}
                type="button"
                role="option"
                className="acilir-oge"
                aria-selected={buMu}
                disabled={!olur && !buMu}
                onClick={() => sec(tanim)}
              >
                {tanim && <TanimAvatari tanim={tanim} boyut={AVATAR_BOYUTU} halka="transparent" />}
                <b>{tanim?.name ?? m.ajansiz}</b>
                {!olur && <em>{m.programlaOlmaz(AJAN_ADLARI[calistiran].ad)}</em>}
                {olur && !buMu && tanim?.runs_on && (
                  <em>
                    {sorulanAdi(
                      tanim.runs_on,
                      tanim.effort && cabaAdi(secim, tanim.runs_on.agent, tanim.effort),
                    )}
                  </em>
                )}
                {buMu && olur && <Simge ad="check" boyut={15} kalinlik={2.4} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
