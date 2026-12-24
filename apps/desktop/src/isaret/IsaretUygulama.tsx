import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSistemAzHareket } from "../gorunum/GorunumSaglayici";
import { kayitliGorunum } from "../gorunum/gorunumAyari";
import type { EkranIsareti, IsaretKabugu } from "../uygulama/kabuk";
import { altindaMi, type Boyut, cerceve, noktaMi, yaziYeri } from "./yer";
import "./isaret.css";

/** The window over a whole screen that shows where an agent points, and nothing else. */
export function IsaretUygulama({ kabuk }: { kabuk: Pick<IsaretKabugu, "dinle"> }) {
  const [isaret, setIsaret] = useState<{ sira: number; olan: EkranIsareti } | null>(null);
  const sistemAz = useSistemAzHareket();
  // biome-ignore lint/correctness/useExhaustiveDependencies: read for each mark, for the main window may have changed it since
  useLayoutEffect(() => {
    const az = kayitliGorunum().azHareket ?? sistemAz;
    document.documentElement.dataset.hareket = az ? "az" : "tam";
  }, [isaret, sistemAz]);
  useEffect(() => {
    kabuk
      .dinle((olan) => setIsaret((onceki) => ({ sira: (onceki?.sira ?? 0) + 1, olan })))
      .catch((hata: unknown) => {
        console.error("phoenix: the marks cannot be heard", hata);
      });
  }, [kabuk]);
  // A new mark comes in anew, though it stands where the one before stood.
  return isaret && <Isaret key={isaret.sira} isaret={isaret.olan} />;
}

function ekran(): Boyut {
  return { width: window.innerWidth, height: window.innerHeight };
}

/** One mark: a frame around an area or an arrow at a point, and the agent's words. */
export function Isaret({ isaret }: { isaret: EkranIsareti }) {
  const yazi = useRef<HTMLDivElement>(null);
  const [olcu, setOlcu] = useState<Boyut>({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const kutu = yazi.current;
    if (!kutu) {
      return;
    }
    const olc = () => setOlcu({ width: kutu.offsetWidth, height: kutu.offsetHeight });
    olc();
    // The words take another width once their font has come.
    const izleyen = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(olc);
    izleyen?.observe(kutu);
    return () => izleyen?.disconnect();
  }, []);
  const nokta = noktaMi(isaret);
  return (
    <div className="isaret">
      {nokta ? (
        <svg
          className={altindaMi(isaret, olcu, ekran()) ? "isaret-ok alttan" : "isaret-ok"}
          style={{ left: isaret.left, top: isaret.top }}
          viewBox="0 0 24 32"
          aria-hidden="true"
        >
          <path d="M12 31 2.5 12.5a2 2 0 0 1 2.6-2.7L12 13l6.9-3.2a2 2 0 0 1 2.6 2.7Z" />
        </svg>
      ) : (
        <div className="isaret-cerceve" style={cerceve(isaret, ekran())} />
      )}
      <div ref={yazi} className="isaret-yazi" style={yaziYeri(isaret, olcu, ekran())} role="status">
        <b>{isaret.who}</b>
        <span dir="auto">{isaret.text}</span>
      </div>
    </div>
  );
}
