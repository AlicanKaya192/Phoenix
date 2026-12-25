import type { Ilerleme, IlerlemeAdimi } from "../durum/sohbet";
import { Simge } from "../ortak/Simge";
import "../sohbet/sohbet.css";
import "./ilerleme.css";
import { useIlerlemeMetinleri } from "./metinler";

const ISARET_BOYU = 11;

/** The agent's own list of what it is doing; it changes where it stands. */
export function IlerlemeKarti({ ilerleme }: { ilerleme: Ilerleme }) {
  const m = useIlerlemeMetinleri();
  const { adimlar, biten, toplam, suruyor } = ilerleme;
  const kalan = toplam - adimlar.length;

  return (
    <section className="ile-kart" aria-label={m.ilerleme}>
      <div className="ile-bas">
        <span>{m.ilerleme}</span>
        <span className="mono">{`${biten}/${toplam}`}</span>
      </div>
      <ul className="ile-adimlar">
        {adimlar.map((adim, sira) => (
          // The list has no names for its steps; their place is all there is.
          // biome-ignore lint/suspicious/noArrayIndexKey: see above
          <Adim key={sira} adim={adim} suruyor={suruyor} />
        ))}
      </ul>
      {kalan > 0 && <span className="help">{m.dahaFazla(kalan)}</span>}
    </section>
  );
}

function Adim({ adim, suruyor }: { adim: IlerlemeAdimi; suruyor: boolean }) {
  const m = useIlerlemeMetinleri();
  const durum = adim.durum === "running" && !suruyor ? "stopped" : adim.durum;
  return (
    <li className={`ile-adim ${durum}`} aria-current={durum === "running" ? "step" : undefined}>
      <span className="ile-simge" role="img" aria-label={m.durum[durum]}>
        {durum === "done" && <Simge ad="check" boyut={ISARET_BOYU} kalinlik={3} />}
        {durum === "running" && (
          <>
            <i />
            <i />
            <i />
          </>
        )}
        {durum === "stopped" && <Simge ad="yarida" boyut={ISARET_BOYU + 6} />}
      </span>
      <span>{adim.metin}</span>
      {adim.sayac && <span className="mono faint">{adim.sayac}</span>}
    </li>
  );
}
