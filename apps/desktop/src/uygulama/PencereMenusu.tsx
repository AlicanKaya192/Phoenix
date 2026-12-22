import { type KeyboardEvent as TusOlayi, useEffect } from "react";
import { useAyarMetinleri } from "../ayarlar/metinler";
import { useAcilirMenu } from "../ortak/acilirMenu";
import { AJAN_ADLARI } from "../ortak/ajanlar";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import { useUygulamaMetinleri } from "./metinler";

const OGE = "[role=menuitem]";

export interface MenuIslevleri {
  onClaudeOturumlari: () => void;
  onAyarlar: () => void;
  onHakkinda: () => void;
}

interface PencereMenusuProps extends MenuIslevleri {
  /** Entries nothing stands behind yet are drawn only in the design-data mode. */
  tumu: boolean;
  /** Drawn open; the design's sample shows it. */
  ilkAcik?: boolean;
}

/** The title bar's "···" and the menu it opens (v6b.py `nokta_menusu`). */
export function PencereMenusu({
  onClaudeOturumlari,
  onAyarlar,
  onHakkinda,
  tumu,
  ilkAcik,
}: PencereMenusuProps) {
  const m = useUygulamaMetinleri();
  const { kisayolAyarlar } = useAyarMetinleri();
  const { acik, dugme, menu, degistir, kapat } = useAcilirMenu(ilkAcik);

  useEffect(() => {
    if (acik) {
      menu.current?.querySelector<HTMLButtonElement>(OGE)?.focus();
    }
  }, [acik, menu]);

  const tusla = (olay: TusOlayi<HTMLDivElement>) => {
    const liste = [...olay.currentTarget.querySelectorAll<HTMLElement>(OGE)];
    const sira = liste.indexOf(document.activeElement as HTMLElement);
    const hedefler: Record<string, number> = {
      ArrowDown: (sira + 1) % liste.length,
      ArrowUp: (sira - 1 + liste.length) % liste.length,
      Home: 0,
      End: liste.length - 1,
    };
    const hedef = hedefler[olay.key];
    if (hedef !== undefined) {
      olay.preventDefault();
      liste[hedef]?.focus();
    }
  };

  const oge = (simge: SimgeAdi, ad: string, is?: () => void, kisayol?: string) => (
    <button
      type="button"
      role="menuitem"
      className="pm-oge"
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
        <Simge ad="dots" boyut={16} />
      </button>
      {acik && (
        <div ref={menu} className="pm-liste" role="menu" aria-label={m.menu} onKeyDown={tusla}>
          <div className="pm-baslik">{m.cliOturumlari}</div>
          {oge("liste", m.iceAktarBaslik(AJAN_ADLARI.claude.urun), onClaudeOturumlari)}
          {tumu && oge("liste", m.iceAktarBaslik(AJAN_ADLARI.codex.ad))}
          <div className="pm-not">{m.iceAktarYardim}</div>
          <hr />
          {oge("gear", m.ayarlar, onAyarlar, kisayolAyarlar)}
          {tumu && oge("kbd", m.klavyeKisayollari)}
          <hr />
          {tumu && oge("indir", m.guncellemeDenetle)}
          {oge("info", m.phoenixHakkinda, onHakkinda)}
        </div>
      )}
    </div>
  );
}
