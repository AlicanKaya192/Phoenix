import { useEffect } from "react";
import { useAktarmaMetinleri } from "../aktarma/metinler";
import { useKisayolYazisi } from "../komutlar/kisayollar";
import { oklarlaGez, useAcilirMenu } from "../ortak/acilirMenu";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import { useRehberMetinleri } from "../rehber/metinler";
import { useUygulamaMetinleri } from "./metinler";

const OGE = "[role=menuitem]";

export interface MenuIslevleri {
  /** Opens the list of the chats held in other programs. */
  onSohbetAktar: () => void;
  onAyarlar: () => void;
  onKisayollar: () => void;
  /** Opens the introduction again. */
  onRehber: () => void;
  /** Looks for a newer version; absent where Phoenix cannot be updated from. */
  onGuncelle?: () => void;
  onHakkinda: () => void;
}

interface PencereMenusuProps extends MenuIslevleri {
  /** Entries nothing stands behind yet are drawn only in the design-data mode. */
  tumu: boolean;
  /** Drawn open; the design's sample shows it. */
  ilkAcik?: boolean;
}

/** The three lines the title bar begins with, and the menu they open (v6b.py `nokta_menusu`). */
export function PencereMenusu({
  onSohbetAktar,
  onAyarlar,
  onKisayollar,
  onRehber,
  onGuncelle,
  onHakkinda,
  tumu,
  ilkAcik,
}: PencereMenusuProps) {
  const m = useUygulamaMetinleri();
  const { baslik: rehber } = useRehberMetinleri();
  const { baslik: sohbetAktar } = useAktarmaMetinleri();
  const kisayolAyarlar = useKisayolYazisi("ayarlar");
  const { acik, dugme, menu, degistir, kapat } = useAcilirMenu(ilkAcik);

  useEffect(() => {
    if (acik) {
      menu.current?.querySelector<HTMLButtonElement>(OGE)?.focus();
    }
  }, [acik, menu]);

  const oge = (simge: SimgeAdi, ad: string, is?: () => void, kisayol?: string | null) => (
    <button
      type="button"
      role="menuitem"
      className="acilir-oge"
      onClick={() => {
        kapat();
        is?.();
      }}
    >
      <Simge ad={simge} boyut={16} />
      <span>{ad}</span>
      {kisayol && <span className="kbd">{kisayol}</span>}
    </button>
  );

  return (
    <div className="pm">
      <button
        ref={dugme}
        type="button"
        className={acik ? "ibtn basili" : "ibtn"}
        aria-label={m.menu}
        title={m.menu}
        aria-haspopup="menu"
        aria-expanded={acik}
        onClick={degistir}
      >
        <Simge ad="menu" boyut={18} />
      </button>
      {acik && (
        <div
          ref={menu}
          className="acilir-kutu pm-liste"
          role="menu"
          aria-label={m.menu}
          onKeyDown={(olay) => oklarlaGez(olay, OGE)}
        >
          {oge("liste", sohbetAktar, onSohbetAktar)}
          <hr />
          {oge("gear", m.ayarlar, onAyarlar, kisayolAyarlar)}
          {oge("kbd", m.klavyeKisayollari, onKisayollar)}
          <hr />
          {oge("soru", rehber, onRehber)}
          {(tumu || onGuncelle) && oge("indir", m.guncellemeDenetle, onGuncelle)}
          {oge("info", m.phoenixHakkinda, onHakkinda)}
        </div>
      )}
    </div>
  );
}
