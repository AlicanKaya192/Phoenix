import { type KeyboardEvent, useContext, useEffect } from "react";
import { KisayolBaglami, useKisayolYazisi } from "../komutlar/kisayollar";
import { basildiMi } from "../komutlar/tus";
import { oklarlaGez, useAcilirMenu } from "../ortak/acilirMenu";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import { useYanYanaMetinleri } from "./metinler";
import { Tus } from "./parcalar";

const OGE = "[role=menuitem]";

export interface BolmeMenusuIslevleri {
  onTekBasina: () => void;
  onDegistir: () => void;
  onKapat: () => void;
}

interface BolmeMenusuProps extends BolmeMenusuIslevleri {
  /** Drawn open; the design's sample shows it. */
  ilkAcik?: boolean;
}

/** A pane's "···" and the menu it opens (v6e.py `pano_menusu`). */
export function BolmeMenusu({ onTekBasina, onDegistir, onKapat, ilkAcik }: BolmeMenusuProps) {
  const m = useYanYanaMetinleri();
  const { kisayollar } = useContext(KisayolBaglami);
  const kisayolKapat = useKisayolYazisi("bolme-kapat");
  const { acik, dugme, menu, degistir, kapat } = useAcilirMenu(ilkAcik);

  useEffect(() => {
    if (acik) {
      menu.current?.querySelector<HTMLButtonElement>(OGE)?.focus();
    }
  }, [acik, menu]);

  const tus = (olay: KeyboardEvent<HTMLDivElement>) => {
    oklarlaGez(olay, OGE);
    // The menu names this shortcut, so here it means this pane, not the focused one.
    if (basildiMi(olay.nativeEvent, kisayollar["bolme-kapat"])) {
      olay.preventDefault();
      olay.stopPropagation();
      onKapat();
    }
  };

  const oge = (simge: SimgeAdi, ad: string, is: () => void, kisayol?: string | null) => (
    <button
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
      {kisayol && <Tus>{kisayol}</Tus>}
    </button>
  );

  return (
    <>
      <button
        ref={dugme}
        type="button"
        className={acik ? "yy-dugme basili" : "yy-dugme"}
        aria-label={m.menu}
        title={m.menu}
        aria-haspopup="menu"
        aria-expanded={acik}
        onClick={degistir}
      >
        <Simge ad="dots" boyut={15} />
      </button>
      {acik && (
        <div
          ref={menu}
          className="acilir-kutu yy-menu"
          role="menu"
          aria-label={m.menu}
          onKeyDown={tus}
        >
          {oge("tekbasina", m.tekBasina, onTekBasina)}
          {oge("degis", m.degistir, onDegistir)}
          <hr />
          {oge("x", m.kapat, onKapat, kisayolKapat)}
          <div className="yy-menu-not">{m.kapatNotu}</div>
        </div>
      )}
    </>
  );
}
