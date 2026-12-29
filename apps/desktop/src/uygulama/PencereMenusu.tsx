import { useEffect } from "react";
import { useKisayolYazisi } from "../komutlar/kisayollar";
import { oklarlaGez, useAcilirMenu } from "../ortak/acilirMenu";
import { AJAN_ADLARI } from "../ortak/ajanlar";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import { useRehberMetinleri } from "../rehber/metinler";
import { useUygulamaMetinleri } from "./metinler";

const OGE = "[role=menuitem]";

export interface MenuIslevleri {
  onClaudeOturumlari: () => void;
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
  onClaudeOturumlari,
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
          <div className="pm-baslik">{m.cliOturumlari}</div>
          {oge("liste", m.iceAktarBaslik(AJAN_ADLARI.claude.urun), onClaudeOturumlari)}
          {tumu && oge("liste", m.iceAktarBaslik(AJAN_ADLARI.codex.ad))}
          <div className="pm-not">{m.iceAktarYardim}</div>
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
