import { useEffect } from "react";
import { useAyarMetinleri } from "../ayarlar/metinler";
import { useKisayolYazisi } from "../komutlar/kisayollar";
import { oklarlaGez, useAcilirMenu } from "../ortak/acilirMenu";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import { useRutinMetinleri } from "../rutin/metinler";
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
  /** Opens what agents do by themselves at set times. */
  onRutinler?: () => void;
  /** Opens the settings on the services and accounts the agents may use. */
  onEklentiler?: () => void;
  /** Opens the control room, where the agents are. */
  onAjanlar?: () => void;
  /** Opens the settings on the accounts. */
  onHesaplar?: () => void;
  /** Opens the vault; absent while it is off, as it is until the user turns it on. */
  onVault?: () => void;
}

interface AnaMenuProps extends AnaMenuIslevleri {
  /** The page of the routines is open. */
  rutinlerde?: boolean;
  /** How many of them wait for the user. */
  rutinBekleyen?: number;
  kip: AnaKip;
  /** Shown after "Agents", such as "3 etkin". */
  ajanOzeti: string | null;
}

interface MenuOgesi {
  simge: SimgeAdi;
  ad: string;
  ozet?: string | null;
  /** The page it opens is the one that is open. */
  secili?: boolean;
  /** Something behind it waits for the user: how much, and what that is called. */
  bekleyen?: { sayi: number; ad: string } | null;
  kisayol?: string | null;
  is?: () => void;
}

/** The sidebar's main menu; what it has no row of its own for is under the last one. */
export function AnaMenu({
  kip,
  ajanOzeti,
  rutinlerde = false,
  rutinBekleyen = 0,
  ...isler
}: AnaMenuProps) {
  const m = useAnaMenuMetinleri();
  const rutin = useRutinMetinleri();
  const { sayfalar } = useAyarMetinleri();
  const { ara, ajanlar, hesaplar } = useUygulamaMetinleri();
  const { vault } = useVaultMetinleri();
  const kisayollar = {
    yeni: useKisayolYazisi("yeni-oturum"),
    ara: useKisayolYazisi("ara"),
    projeler: useKisayolYazisi("klasor-sec"),
    kitaplik: useKisayolYazisi("ayar-komutlar"),
    eklentiler: useKisayolYazisi("ayar-eklentiler"),
    ajanlar: useKisayolYazisi("kontrol-odasi"),
    hesaplar: useKisayolYazisi("ayar-hesaplar"),
    vault: useKisayolYazisi("vault"),
  };
  const projeler: MenuOgesi = {
    simge: "projeler",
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
    ...(kip === "kod" ? [projeler] : []),
    { simge: "kitaplik", ad: m.kitaplik, kisayol: kisayollar.kitaplik, is: isler.onKitaplik },
    {
      simge: "saat",
      ad: rutin.baslik,
      is: isler.onRutinler,
      secili: rutinlerde,
      bekleyen:
        rutinBekleyen > 0 ? { sayi: rutinBekleyen, ad: rutin.bekleyen(rutinBekleyen) } : null,
    },
    ...(isler.onVault ? [kasa] : []),
    {
      simge: "fis",
      ad: sayfalar.eklentiler,
      kisayol: kisayollar.eklentiler,
      is: isler.onEklentiler,
    },
  ];
  const digerleri: MenuOgesi[] = [
    oda,
    { simge: "key", ad: hesaplar, kisayol: kisayollar.hesaplar, is: isler.onHesaplar },
  ];
  return (
    <nav className="nav" aria-label={m.menu}>
      {satirlar.map(({ simge, ad, kisayol, is, secili, bekleyen }) => (
        <button
          key={ad}
          type="button"
          className={secili ? "nitem secili" : "nitem"}
          aria-current={secili ? "page" : undefined}
          title={kisayol ?? undefined}
          onClick={is}
        >
          <Simge ad={simge} boyut={18} />
          <span className="ana-ad">{ad}</span>
          {bekleyen && (
            <span className="ana-bekleyen" role="img" aria-label={bekleyen.ad} title={bekleyen.ad}>
              {bekleyen.sayi}
            </span>
          )}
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
        <Simge ad="dots" boyut={18} />
        <span className="ana-ad">{m.diger}</span>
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
