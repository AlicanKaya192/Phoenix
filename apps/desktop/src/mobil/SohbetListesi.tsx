import { AjanLogosu } from "../ortak/AjanLogosu";
import { klasorAdi, projeKlasoru } from "../ortak/projeKlasoru";
import { Simge } from "../ortak/Simge";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { useTarihMetni } from "../uygulama/tarihMetni";
import { projelereAyir } from "./kayitlar";
import { useMobilMetinleri } from "./metinler";

interface SohbetListesiProps {
  sohbetler: readonly SessionSummary[];
  /** The chats with a card that waits. */
  bekleyenler: ReadonlySet<string>;
  /** Those whose agent works now. */
  calisanlar: ReadonlySet<string>;
  onAc: (kimlik: string) => void;
}

/** The chats the user has picked for the phone, by their project (v4b.py `telefon_projeler`). */
export function SohbetListesi({ sohbetler, bekleyenler, calisanlar, onAc }: SohbetListesiProps) {
  const m = useMobilMetinleri();
  const tarih = useTarihMetni(new Date());
  if (sohbetler.length === 0) {
    return (
      <div className="mbl-bos">
        <Simge ad="chat" boyut={28} />
        <b>{m.sohbetYok}</b>
        <p>{m.sohbetYokNasil}</p>
      </div>
    );
  }
  return projelereAyir(sohbetler).map(({ klasor, sohbetler: ait }) => (
    <section key={klasor ?? ""} className="mbl-grup">
      <h2>{klasor === null ? m.projesiz : klasorAdi(projeKlasoru(klasor))}</h2>
      <div className="mbl-liste">
        {ait.map(({ session_id, title, agent, last_event_at_ms }) => (
          <button key={session_id} type="button" onClick={() => onAc(session_id)}>
            <AjanLogosu tur={agent ?? "claude"} boyut={30} halka="var(--surface)" />
            <span className="pcol">
              <b>{title}</b>
              <span>
                {bekleyenler.has(session_id)
                  ? m.onayBekliyor
                  : calisanlar.has(session_id)
                    ? m.calisiyor
                    : tarih(last_event_at_ms)}
              </span>
            </span>
            {bekleyenler.has(session_id) ? (
              <span className="mbl-nokta mbl-uyari" />
            ) : (
              calisanlar.has(session_id) && <span className="mbl-nokta" />
            )}
            <Simge ad="chevr" boyut={16} />
          </button>
        ))}
      </div>
    </section>
  ));
}
