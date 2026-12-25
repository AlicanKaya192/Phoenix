import { useEffect } from "react";
import { useKisayolYazisi } from "../komutlar/kisayollar";
import { oklarlaGez, useAcilirMenu } from "../ortak/acilirMenu";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import { useUygulamaMetinleri } from "../uygulama/metinler";
import { useVaultMetinleri } from "../vault/metinler";
import type { AnaKip } from "./kip";
import { useAnaMenuMetinleri } from "./metinler";
import "./anaMenu.css";

const OGE = "[role=menuitem]";

export interface AnaMenuIslevleri {
  onYeni?: () => void;
  onAra?: () => void;
  /** Lets the user choose the project. */
  onProjeler?: () => void;
  /** Opens the commands and skills of this computer. */
  onKitaplik?: () => void;
  /** Opens the control room, where the agents are. */
  onAjanlar?: () => void;
  /** Opens the settings on the accounts. */
  onHesaplar?: () => void;
  /** Opens the vault; absent while it is off, as it is until the user turns it on. */
  onVault?: () => void;
}

interface AnaMenuProps extends AnaMenuIslevleri {
  kip: AnaKip;
  /** Shown after "Agents", such as "3 etkin". */
  ajanOzeti: string | null;
}

interface MenuOgesi {
  simge: SimgeAdi;
  ad: string;
  ozet?: string | null;
  kisayol?: string | null;
  is?: () => void;
}

/** The sidebar's main menu; what it has no row of its own for is under the last one. */
export function AnaMenu({ kip, ajanOzeti, ...isler }: AnaMenuProps) {
  const m = useAnaMenuMetinleri();
  const { ara, ajanlar, hesaplar } = useUygulamaMetinleri();
  const { vault } = useVaultMetinleri();
  const kisayollar = {
    yeni: useKisayolYazisi("yeni-oturum"),
    ara: useKisayolYazisi("ara"),
    projeler: useKisayolYazisi("klasor-sec"),
    kitaplik: useKisayolYazisi("ayar-komutlar"),
    ajanlar: useKisayolYazisi("kontrol-odasi"),
    hesaplar: useKisayolYazisi("ayar-hesaplar"),
    vault: useKisayolYazisi("vault"),
  };
  const kodda = kip === "kod";
  const projeler: MenuOgesi = {
    simge: "folder",
    ad: m.projeler,
    kisayol: kisayollar.projeler,
    is: isler.onProjeler,
  };
  const oda: MenuOgesi = {
    simge: "bot",
    ad: ajanlar,
    ozet: ajanOzeti,
    kisayol: kisayollar.ajanlar,
    is: isler.onAjanlar,
  };
  const kasa: MenuOgesi = {
    simge: "note",
    ad: vault,
    kisayol: kisayollar.vault,
    is: isler.onVault,
  };
  const satirlar: MenuOgesi[] = [
    { simge: "plus", ad: m.yeni, kisayol: kisayollar.yeni, is: isler.onYeni },
    { simge: "search", ad: ara, kisayol: kisayollar.ara, is: isler.onAra },
    ...(kodda ? [projeler] : []),
    { simge: "book", ad: m.kitaplik, kisayol: kisayollar.kitaplik, is: isler.onKitaplik },
  ];
  const digerleri: MenuOgesi[] = [
    ...(kodda ? [oda] : []),
    { simge: "key", ad: hesaplar, kisayol: kisayollar.hesaplar, is: isler.onHesaplar },
    ...(isler.onVault ? [kasa] : []),
  ];
  return (
    <nav className="nav" aria-label={m.menu}>
      {satirlar.map((oge) => (
        <button key={oge.ad} type="button" className="nitem" onClick={oge.is}>
          <OgeIci {...oge} />
        </button>
      ))}
      <Digerleri ogeler={digerleri} />
    </nav>
  );
}

function OgeIci({ simge, ad, ozet, kisayol }: MenuOgesi) {
  return (
    <>
      <Simge ad={simge} />
      <span className="ana-ad">{ad}</span>
      {ozet && <span className="cnt">{ozet}</span>}
      {kisayol && <span className="kbd">{kisayol}</span>}
    </>
  );
}

function Digerleri({ ogeler }: { ogeler: readonly MenuOgesi[] }) {
  const m = useAnaMenuMetinleri();
  const { acik, dugme, menu, degistir, kapat } = useAcilirMenu();

  useEffect(() => {
    if (acik) {
      menu.current?.querySelector<HTMLButtonElement>(OGE)?.focus();
    }
  }, [acik, menu]);

  return (
    <div className="ana-diger">
      <button
        ref={dugme}
        type="button"
        className={acik ? "nitem basili" : "nitem"}
        aria-haspopup="menu"
        aria-expanded={acik}
        onClick={degistir}
      >
        <OgeIci simge="dots" ad={m.diger} />
      </button>
      {acik && (
        <div
          ref={menu}
          className="acilir-kutu"
          role="menu"
          aria-label={m.diger}
          onKeyDown={(olay) => {
            // Where the sidebar is a drawer, the key closes the list only.
            if (olay.key === "Escape") {
              olay.stopPropagation();
              kapat();
            }
            oklarlaGez(olay, OGE);
          }}
        >
          {ogeler.map((oge) => (
            <button
              key={oge.ad}
              type="button"
              role="menuitem"
              className="acilir-oge"
              onClick={() => {
                kapat();
                oge.is?.();
              }}
            >
              <OgeIci {...oge} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
