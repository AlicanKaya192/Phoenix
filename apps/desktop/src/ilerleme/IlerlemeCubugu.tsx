import { useSohbetMetinleri } from "../sohbet/metinler";
import "./ilerleme.css";
import { useIlerlemeMetinleri } from "./metinler";
import { type Oran, yuzdesi } from "./oran";

/** What a number of how far an agent is says to who does not see it. */
export function useOranSozleri(oran: Oran) {
  const m = useIlerlemeMetinleri();
  const { yuzde } = useSohbetMetinleri();
  const sayi = yuzdesi(oran);
  const soz = m.bitenAdim(oran.biten, oran.toplam);
  return {
    sayi,
    yazi: yuzde(sayi),
    oznitelikler: {
      role: "progressbar",
      "aria-label": m.ilerleme,
      "aria-valuemin": 0,
      "aria-valuemax": 100,
      "aria-valuenow": sayi,
      "aria-valuetext": `${yuzde(sayi)}, ${soz}`,
      title: soz,
    } as const,
  };
}

/** How far an agent is, over a thin bar; `genis` fills its row and has the number at its end. */
export function IlerlemeCubugu({ oran, genis = false }: { oran: Oran; genis?: boolean }) {
  const { sayi, yazi, oznitelikler } = useOranSozleri(oran);
  return (
    <span className={genis ? "ile-cubuk genis" : "ile-cubuk"} {...oznitelikler}>
      <span className="mono">{yazi}</span>
      <span className="ile-yol">
        <span className="ile-dolu" style={{ width: `${sayi}%` }} />
      </span>
    </span>
  );
}
