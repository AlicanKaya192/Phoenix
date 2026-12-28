import {
  memo,
  type KeyboardEvent as TusOlayi,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { DilBaglami } from "../dil/dil";
import { oklarlaGez } from "../ortak/acilirMenu";
import { Simge } from "../ortak/Simge";
import { type AgacSatiri, agacSatirlari, klasoru } from "./agac";
import { useVaultMetinleri } from "./metinler";
import { type SilinenSatir, useNotMenusu } from "./notMenusu";

interface NotAgaciProps {
  notlar: readonly string[];
  klasorler: readonly string[];
  secili: string | null;
  onSec: (yol: string) => void;
  /** Without it nothing can be removed from the list. */
  onSil?: (satir: SilinenSatir) => void;
}

const DOLGU = 8;
const GIRINTI = 16;

function ustKlasorler(yol: string): string[] {
  const ust = klasoru(yol);
  return ust === "" ? [] : [ust, ...ustKlasorler(ust)];
}

/**
 * The notes in their folders. One row is in the tab order; the arrows go to the
 * others, open a folder and close it.
 */
export const NotAgaci = memo(function NotAgaci({
  notlar,
  klasorler,
  secili,
  onSec,
  onSil,
}: NotAgaciProps) {
  const m = useVaultMetinleri();
  const dil = useContext(DilBaglami);
  const [kapali, setKapali] = useState<ReadonlySet<string>>(new Set());
  const [imlec, setImlec] = useState<string | null>(null);
  const { menu, menuAc } = useNotMenusu(onSec, onSil);
  const satirlar = useMemo(
    () => agacSatirlari(notlar, klasorler, kapali, dil),
    [notlar, klasorler, kapali, dil],
  );

  // A note opened from elsewhere is not left behind a closed folder.
  useEffect(() => {
    if (secili !== null) {
      const ustler = ustKlasorler(secili);
      setKapali((onceki) =>
        ustler.some((yol) => onceki.has(yol))
          ? new Set([...onceki].filter((yol) => !ustler.includes(yol)))
          : onceki,
      );
    }
  }, [secili]);

  const klasoruCevir = (yol: string, kapat: boolean) =>
    setKapali((onceki) => {
      const sonraki = new Set(onceki);
      if (kapat) {
        sonraki.add(yol);
      } else {
        sonraki.delete(yol);
      }
      return sonraki;
    });

  const duraklar = [imlec, secili, satirlar[0]?.yol];
  const durak = duraklar.find((yol) => satirlar.some((satir) => satir.yol === yol));

  const tus = (olay: TusOlayi<HTMLElement>) => {
    const satir = satirlar.find(({ yol }) => yol === imlec);
    if (satir && onSil && olay.key === "Delete") {
      onSil(satir);
    } else if (satir?.klasorMu && olay.key === "ArrowRight" && kapali.has(satir.yol)) {
      klasoruCevir(satir.yol, false);
    } else if (satir?.klasorMu && olay.key === "ArrowLeft" && !kapali.has(satir.yol)) {
      klasoruCevir(satir.yol, true);
    } else if (satir && olay.key === "ArrowLeft") {
      const ust = satirlar.findIndex(({ yol }) => yol === klasoru(satir.yol));
      olay.currentTarget.querySelectorAll<HTMLElement>("button")[ust]?.focus();
    } else {
      oklarlaGez(olay, "button");
      return;
    }
    olay.preventDefault();
  };

  return (
    <>
      <div className="vlt-agac" role="tree" aria-label={m.agac} tabIndex={-1} onKeyDown={tus}>
        {satirlar.map((satir) => (
          <button
            key={satir.klasorMu ? `${satir.yol}/` : satir.yol}
            type="button"
            role="treeitem"
            className={satir.yol === secili ? "vlt-satir on" : "vlt-satir"}
            style={{ paddingLeft: DOLGU + satir.derinlik * GIRINTI }}
            title={satir.ad}
            tabIndex={satir.yol === durak ? 0 : -1}
            aria-level={satir.derinlik + 1}
            aria-expanded={satir.klasorMu ? !kapali.has(satir.yol) : undefined}
            aria-selected={satir.yol === secili}
            onFocus={() => setImlec(satir.yol)}
            onContextMenu={(olay) => menuAc(satir, olay)}
            onClick={() =>
              satir.klasorMu ? klasoruCevir(satir.yol, !kapali.has(satir.yol)) : onSec(satir.yol)
            }
          >
            <SatirSimgesi satir={satir} kapali={kapali.has(satir.yol)} />
            <span className="vlt-ad">{satir.ad}</span>
          </button>
        ))}
      </div>
      {menu}
    </>
  );
});

function SatirSimgesi({ satir, kapali }: { satir: AgacSatiri; kapali: boolean }) {
  if (!satir.klasorMu) {
    return <Simge ad="note" boyut={13} />;
  }
  return (
    <span className={kapali ? "vlt-klasor kapali" : "vlt-klasor"}>
      <Simge ad="folder" boyut={13} />
    </span>
  );
}
