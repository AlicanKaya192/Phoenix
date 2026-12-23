import type { Ilerleme, IlerlemeAdimi } from "../durum/sohbet";
import { Halka } from "../ortak/Halka";
import { Simge } from "../ortak/Simge";
import { useSohbetMetinleri } from "../sohbet/metinler";
import "../sohbet/sohbet.css";
import "./ilerleme.css";
import { useIlerlemeMetinleri } from "./metinler";
import { useSaniyeliSaat } from "./useSaniyeliSaat";

const SIMGE_BOYU = 15;
/** How full the ring of a running step is drawn; it measures nothing. */
const SUREN_HALKA = 38;

/** The agent's own list of what it is doing; it changes where it stands. */
export function IlerlemeKarti({ ilerleme }: { ilerleme: Ilerleme }) {
  const m = useIlerlemeMetinleri();
  const { yuzde } = useSohbetMetinleri();
  const saat = useSaniyeliSaat();
  const { adimlar, biten, toplam, guncellemeMs, suruyor } = ilerleme;
  // Rounded down: it is full only when nothing is left.
  const pay = Math.floor((biten / toplam) * 100);
  const kalan = toplam - adimlar.length;

  return (
    <section className="perm x4a-nt" aria-label={m.ilerleme}>
      <div className="phead">
        <Simge ad="yenile" boyut={16} renk="var(--muted)" />
        <b>{m.ilerleme}</b>
        <span className="sp" />
        <span className="faint">{m.guncellendi(saat(guncellemeMs))}</span>
      </div>
      <ul className="ile-adimlar">
        {adimlar.map((adim, sira) => (
          // The list has no names for its steps; their place is all there is.
          // biome-ignore lint/suspicious/noArrayIndexKey: see above
          <Adim key={sira} adim={adim} suruyor={suruyor} />
        ))}
      </ul>
      {kalan > 0 && <span className="help">{m.dahaFazla(kalan)}</span>}
      <div className="ile-oran">
        <span
          className="ile-cubuk"
          role="progressbar"
          aria-label={m.ilerleme}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pay}
        >
          <i style={{ width: `${pay}%` }} />
        </span>
        <span className="mono faint">{yuzde(pay)}</span>
      </div>
      <span className="help">{m.yerinde}</span>
    </section>
  );
}

function Adim({ adim, suruyor }: { adim: IlerlemeAdimi; suruyor: boolean }) {
  const m = useIlerlemeMetinleri();
  const durum = adim.durum === "running" && !suruyor ? "stopped" : adim.durum;
  return (
    <li className={durum === "pending" ? "ile-adim bekliyor" : "ile-adim"}>
      <span className="ile-simge" role="img" aria-label={m.durum[durum]}>
        {durum === "done" && (
          <Simge ad="check" boyut={SIMGE_BOYU} kalinlik={2.2} renk="var(--ok)" />
        )}
        {durum === "running" && <Halka yuzde={SUREN_HALKA} boyut={SIMGE_BOYU} kalinlik={2.4} />}
        {durum === "stopped" && <Simge ad="yarida" boyut={SIMGE_BOYU} renk="var(--muted)" />}
        {durum === "pending" && <Simge ad="nokta" boyut={SIMGE_BOYU} renk="var(--faint)" />}
      </span>
      <span>{adim.metin}</span>
      {adim.sayac && <span className="mono faint">{adim.sayac}</span>}
    </li>
  );
}
