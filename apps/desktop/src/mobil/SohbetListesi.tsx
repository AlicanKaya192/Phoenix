import { type MouseEvent, useState } from "react";
import { AjanLogosu } from "../ortak/AjanLogosu";
import { AJAN_ADLARI } from "../ortak/ajanlar";
import { klasorAdi, projeKlasoru } from "../ortak/projeKlasoru";
import { Simge } from "../ortak/Simge";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { useTarihMetni } from "../uygulama/tarihMetni";
import { projelereAyir } from "./kayitlar";
import { useMobilMetinleri } from "./metinler";

/** So few are found with the eye. */
const ARANMAZ = 5;

interface SohbetListesiProps {
  sohbetler: readonly SessionSummary[];
  /** The chats with a card that waits. */
  bekleyenler: ReadonlySet<string>;
  /** Those whose agent works now. */
  calisanlar: ReadonlySet<string>;
  onAc: (kimlik: string) => void;
  /** The finger stays on it. */
  onMenu: (kimlik: string) => void;
}

/**
 * The chats the user has picked for the phone: first what goes on now, then the others by their
 * project (v4b.py `telefon_projeler`).
 */
export function SohbetListesi({
  sohbetler,
  bekleyenler,
  calisanlar,
  onAc,
  onMenu,
}: SohbetListesiProps) {
  const m = useMobilMetinleri();
  const tarih = useTarihMetni(new Date());
  const [aranan, setAranan] = useState("");
  const basiliTutunca = (kimlik: string) => (olay: MouseEvent) => {
    olay.preventDefault();
    onMenu(kimlik);
  };
  if (sohbetler.length === 0) {
    return (
      <div className="mbl-bos">
        <Simge ad="chat" boyut={28} />
        <b>{m.sohbetYok}</b>
        <p>{m.sohbetYokNasil}</p>
      </div>
    );
  }
  const projesi = ({ scratch, cwd }: SessionSummary) =>
    scratch ? m.projesiz : klasorAdi(projeKlasoru(cwd));
  const kucuk = aranan.trim().toLocaleLowerCase();
  const projeler = projelereAyir(
    sohbetler.filter((it) => `${it.title} ${projesi(it)}`.toLocaleLowerCase().includes(kucuk)),
  );
  const surenMi = ({ session_id }: SessionSummary) =>
    bekleyenler.has(session_id) || calisanlar.has(session_id);
  const surenler = projeler
    .flatMap((proje) => proje.sohbetler)
    .filter(surenMi)
    // What waits for the user comes first.
    .sort(
      (bir, oteki) =>
        Number(bekleyenler.has(oteki.session_id)) - Number(bekleyenler.has(bir.session_id)),
    );
  const duranlar = projeler
    .map(({ klasor, sohbetler: ait }) => ({ klasor, ait: ait.filter((it) => !surenMi(it)) }))
    .filter(({ ait }) => ait.length > 0);

  return (
    <>
      {sohbetler.length > ARANMAZ && (
        <label className="mbl-ara">
          <Simge ad="search" boyut={18} />
          <input
            type="search"
            aria-label={m.ara}
            placeholder={m.ara}
            value={aranan}
            onChange={(olay) => setAranan(olay.target.value)}
          />
        </label>
      )}
      {projeler.length === 0 && <p className="mbl-ortada">{m.bulunamadi}</p>}
      {surenler.length > 0 && (
        <section className="mbl-grup">
          <h2>{m.suruyor}</h2>
          {surenler.map((sohbet) => {
            const bekler = bekleyenler.has(sohbet.session_id);
            return (
              <button
                key={sohbet.session_id}
                type="button"
                className={bekler ? "mbl-suren mbl-bekler" : "mbl-suren"}
                onClick={() => onAc(sohbet.session_id)}
                onContextMenu={basiliTutunca(sohbet.session_id)}
              >
                <AjanLogosu tur={sohbet.agent ?? "claude"} boyut={34} halka="var(--surface)" />
                <span className="pcol mbl-genis">
                  <b>{sohbet.title}</b>
                  <span className="mbl-durum">
                    <i />
                    {bekler ? m.onayBekliyor : m.calisiyor}
                    <span className="mbl-kisalt">· {projesi(sohbet)}</span>
                  </span>
                </span>
                <Simge ad="chevr" boyut={16} />
              </button>
            );
          })}
        </section>
      )}
      {duranlar.map(({ klasor, ait }) => (
        <section key={klasor ?? ""} className="mbl-grup">
          <h2>
            <Simge ad={klasor === null ? "chat" : "folder"} boyut={15} />
            {klasor === null ? m.projesiz : klasorAdi(projeKlasoru(klasor))}
          </h2>
          <div className="mbl-satirlar">
            {ait.map(({ session_id, title, agent, last_event_at_ms }) => (
              <button
                key={session_id}
                type="button"
                className="mbl-satir"
                onClick={() => onAc(session_id)}
                onContextMenu={basiliTutunca(session_id)}
              >
                <AjanLogosu tur={agent ?? "claude"} boyut={34} halka="var(--bg)" />
                <span className="pcol mbl-genis">
                  <b>{title}</b>
                  <span>
                    {AJAN_ADLARI[agent ?? "claude"].ad} · {tarih(last_event_at_ms)}
                  </span>
                </span>
                <Simge ad="chevr" boyut={16} />
              </button>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
