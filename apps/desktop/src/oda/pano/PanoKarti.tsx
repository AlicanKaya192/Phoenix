import { type KeyboardEvent, type PointerEvent, useEffect, useLayoutEffect, useState } from "react";
import { oklarlaGez, useAcilirMenu } from "../../ortak/acilirMenu";
import { Simge, type SimgeAdi } from "../../ortak/Simge";
import type { BoardCard } from "../../protokol/uretilen/BoardCard";
import { useOdaMetinleri } from "../metinler";
import { ajanAdi, HAL_RENGI, OdaAvatari } from "../parcalar";
import { usePanoMetinleri } from "./metinler";
import { type KartOturumu, type KartYeri, komsuYer, SERITLER, type Yon } from "./panoDurumu";

const OGE = "[role=menuitem]";
/** Between the menu and its button, and the edge of the window. */
const ARA = 6;

const YONLER: Record<string, Yon> = {
  ArrowUp: "yukari",
  ArrowDown: "asagi",
  ArrowLeft: "sol",
  ArrowRight: "sag",
};

export interface KartIslevleri {
  onSec: () => void;
  onDuzenle: () => void;
  onSil: () => void;
  onBaslat: () => void;
  onTasi: (yer: KartYeri) => void;
  /** The focus goes to the card on that side. */
  onGez: (yon: Yon) => void;
  onSurukle: (olay: PointerEvent) => void;
  /** Absent where no chat can be opened from here. */
  onOturumuAc?: () => void;
}

interface PanoKartiProps {
  kart: BoardCard;
  kartlar: readonly BoardCard[];
  oturum: KartOturumu | null;
  secili: boolean;
  suruklenen: boolean;
  /** The card being dragged would come before this one. */
  onunde: boolean;
  /** The element that says which keys do what. */
  ipucu: string;
  islevler: KartIslevleri;
}

/** One card: what it is about, its branch, and who works on it. */
export function PanoKarti({
  kart,
  kartlar,
  oturum,
  secili,
  suruklenen,
  onunde,
  ipucu,
  islevler,
}: PanoKartiProps) {
  const m = usePanoMetinleri();
  const calisiyor = oturum !== null && oturum.hal !== "durmus";
  const tus = (olay: KeyboardEvent) => {
    const yon = YONLER[olay.key];
    if (!yon || olay.shiftKey || olay.altKey || olay.metaKey) {
      return;
    }
    olay.preventDefault();
    olay.stopPropagation();
    if (!olay.ctrlKey) {
      islevler.onGez(yon);
      return;
    }
    const yer = komsuYer(kartlar, kart.id, yon);
    if (yer) {
      islevler.onTasi(yer);
    }
  };
  const sinif = ["pan-kart", secili && "on", suruklenen && "suruklenen", onunde && "onunde"]
    .filter(Boolean)
    .join(" ");
  return (
    <li className={sinif} data-kart={kart.id}>
      <div className="pan-kbas">
        <button
          type="button"
          className="pan-ac"
          aria-pressed={secili}
          aria-describedby={ipucu}
          title={kart.title}
          onClick={islevler.onSec}
          onKeyDown={tus}
          onPointerDown={islevler.onSurukle}
        >
          <span>{kart.title}</span>
        </button>
        <KartMenusu
          kart={kart}
          kartlar={kartlar}
          calisiyor={calisiyor}
          oturumVar={oturum !== null}
          islevler={islevler}
        />
      </div>
      {kart.label !== "" && <span className="tag pan-etiket">{kart.label}</span>}
      {kart.branch !== null && (
        <span className="pan-km">
          <Simge ad="branch" boyut={13} />
          <span className="mono pan-kesik" title={kart.branch}>
            {kart.branch}
          </span>
        </span>
      )}
      {oturum && <Calisan oturum={oturum} />}
      {secili && !calisiyor && (
        <button type="button" className="lnk pan-ust" onClick={islevler.onBaslat}>
          <Simge ad="bot" boyut={13} />
          {m.ajanBaslat}
        </button>
      )}
    </li>
  );
}

function Calisan({ oturum }: { oturum: KartOturumu }) {
  const m = usePanoMetinleri();
  const { haller } = useOdaMetinleri();
  return (
    <span className="pan-km">
      <OdaAvatari ajan={oturum.ajan} ad={oturum.ad} boyut={18} />
      <span className="pan-kesik">{ajanAdi(oturum.ajan, oturum.ad)}</span>
      <span className="sp" />
      {oturum.hal === "durmus" ? (
        <span className="faint">{m.durmus}</span>
      ) : (
        <span className={`st st-${HAL_RENGI[oturum.hal]}`}>
          <i />
          {haller[oturum.hal]}
        </span>
      )}
    </span>
  );
}

interface KartMenusuProps extends Pick<PanoKartiProps, "kart" | "kartlar" | "islevler"> {
  calisiyor: boolean;
  oturumVar: boolean;
}

/** All that can be done with a card, for the mouse and the keyboard alike. */
function KartMenusu({ kart, kartlar, calisiyor, oturumVar, islevler }: KartMenusuProps) {
  const m = usePanoMetinleri();
  const { acik, dugme, menu, degistir, kapat } = useAcilirMenu();
  const [yer, setYer] = useState<{ top: number; left: number } | null>(null);

  // The lane scrolls and would cut the menu off, so it stands on the window itself.
  useLayoutEffect(() => {
    const [kutu, basilan] = [
      menu.current?.getBoundingClientRect(),
      dugme.current?.getBoundingClientRect(),
    ];
    if (!acik || !kutu || !basilan) {
      setYer(null);
      return;
    }
    const altta = basilan.bottom + ARA;
    const sigan = Math.min(altta, window.innerHeight - kutu.height - ARA);
    setYer({
      top: Math.max(ARA, sigan),
      left: Math.max(ARA, Math.min(basilan.left, window.innerWidth - kutu.width - ARA)),
    });
  }, [acik, menu, dugme]);
  useEffect(() => {
    if (acik) {
      menu.current?.querySelector<HTMLButtonElement>(OGE)?.focus();
    }
  }, [acik, menu]);

  const oge = (simge: SimgeAdi, ad: string, is: () => void) => (
    <button
      key={ad}
      type="button"
      role="menuitem"
      className="acilir-oge"
      onClick={() => {
        kapat();
        is();
      }}
    >
      <Simge ad={simge} boyut={15} />
      <span>{ad}</span>
    </button>
  );
  const komsu = (yon: Yon) => (acik ? komsuYer(kartlar, kart.id, yon) : null);
  const [yukari, asagi] = [komsu("yukari"), komsu("asagi")];
  return (
    <span className="pan-islem">
      <button
        ref={dugme}
        type="button"
        className="ibtn pan-ib"
        aria-label={m.kartIslemleri(kart.title)}
        aria-haspopup="menu"
        aria-expanded={acik}
        onClick={degistir}
      >
        <Simge ad="dots" boyut={14} />
      </button>
      {acik && (
        <div
          ref={menu}
          className="acilir-kutu pan-menu"
          style={yer ?? undefined}
          role="menu"
          aria-label={m.kartIslemleri(kart.title)}
          onKeyDown={(olay) => oklarlaGez(olay, OGE)}
        >
          {!calisiyor && oge("bot", m.ajanBaslat, islevler.onBaslat)}
          {oturumVar && islevler.onOturumuAc && oge("chat", m.sohbetiAc, islevler.onOturumuAc)}
          {oge("edit", m.duzenle, islevler.onDuzenle)}
          {SERITLER.filter((serit) => serit !== kart.lane).map((serit) =>
            oge("arrow", m.tasi(m.seritler[serit]), () => islevler.onTasi({ serit, onunde: null })),
          )}
          {yukari && oge("up", m.yukari, () => islevler.onTasi(yukari))}
          {asagi && oge("chev", m.asagi, () => islevler.onTasi(asagi))}
          {oge("cop", m.sil, islevler.onSil)}
        </div>
      )}
    </span>
  );
}
