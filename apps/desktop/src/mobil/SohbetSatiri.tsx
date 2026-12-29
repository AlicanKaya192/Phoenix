import type { MouseEvent } from "react";
import { AjanLogosu } from "../ortak/AjanLogosu";
import { klasorAdi, projeKlasoru } from "../ortak/projeKlasoru";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { useTarihMetni } from "../uygulama/tarihMetni";
import { useMobilMetinleri } from "./metinler";

export type SohbetinHali = "bekliyor" | "calisiyor" | "okunmamis" | "duruyor";

/** Which chats have a card that waits, and in which the agent works now. */
export interface Suregiden {
  bekleyenler: ReadonlySet<string>;
  calisanlar: ReadonlySet<string>;
}

export function sohbetinHali(
  { session_id, unread }: SessionSummary,
  { bekleyenler, calisanlar }: Suregiden,
): SohbetinHali {
  if (bekleyenler.has(session_id)) {
    return "bekliyor";
  }
  if (calisanlar.has(session_id)) {
    return "calisiyor";
  }
  return unread ? "okunmamis" : "duruyor";
}

export function useYerAdi(): (sohbet: SessionSummary) => string {
  const m = useMobilMetinleri();
  return ({ scratch, cwd }) => (scratch ? m.projesiz : klasorAdi(projeKlasoru(cwd)));
}

interface SohbetSatiriProps {
  sohbet: SessionSummary;
  hal: SohbetinHali;
  onAc: (kimlik: string) => void;
  /** The finger stays on it. */
  onMenu?: (kimlik: string) => void;
}

/** One chat of a list: its name, below it whose it is and where, and how it stands. */
export function SohbetSatiri({ sohbet, hal, onAc, onMenu }: SohbetSatiriProps) {
  const m = useMobilMetinleri();
  const tarih = useTarihMetni(new Date());
  const yeri = useYerAdi();
  const { session_id, title, agent, last_event_at_ms } = sohbet;
  const surenHal = {
    bekliyor: m.onayBekliyor,
    calisiyor: m.calisiyor,
    okunmamis: null,
    duruyor: null,
  }[hal];
  return (
    <button
      type="button"
      className="mbl-satir"
      data-hal={hal}
      onClick={() => onAc(session_id)}
      onContextMenu={(olay: MouseEvent) => {
        olay.preventDefault();
        onMenu?.(session_id);
      }}
    >
      <span className="pcol mbl-genis">
        <b>{title}</b>
        <span className="mbl-satir-alt">
          <AjanLogosu tur={agent ?? "claude"} boyut={17} halka="transparent" />
          {surenHal && <em>{surenHal}</em>}
          <span className="mbl-kisalt">
            {yeri(sohbet)}
            {!surenHal && ` · ${tarih(last_event_at_ms)}`}
          </span>
        </span>
      </span>
      <i className="mbl-nokta" />
    </button>
  );
}
