import { useEffect } from "react";
import { useFarkMetinleri } from "../fark/metinler";
import { useNoktaMetinleri } from "../noktalar/metinler";
import { oklarlaGez, useAcilirMenu } from "../ortak/acilirMenu";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import "../ortak/ortak.css";

const OGE = "[role=menuitem]";

export interface OturumMenusuIslevleri {
  onDegisiklikler: () => void;
  onNoktalar: () => void;
}

interface OturumMenusuProps {
  baslik: string;
  /** Absent for a session whose folder is not known. */
  islevler?: OturumMenusuIslevleri;
}

/** The session's title and the menu it opens: what can be seen of the session's folder. */
export function OturumMenusu({ baslik, islevler }: OturumMenusuProps) {
  const fark = useFarkMetinleri();
  const nokta = useNoktaMetinleri();
  const { acik, dugme, menu, degistir, kapat } = useAcilirMenu();

  useEffect(() => {
    if (acik) {
      menu.current?.querySelector<HTMLButtonElement>(OGE)?.focus();
    }
  }, [acik, menu]);

  if (!islevler) {
    return (
      <span className="ttl-yazi">
        <span>{baslik}</span>
      </span>
    );
  }
  const oge = (simge: SimgeAdi, ad: string, is: () => void) => (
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
    </button>
  );
  return (
    <span className="oturum-menusu">
      <button
        ref={dugme}
        type="button"
        className="ttl"
        aria-haspopup="menu"
        aria-expanded={acik}
        onClick={degistir}
      >
        <span>{baslik}</span>
        <Simge ad="chev" boyut={14} />
      </button>
      {acik && (
        <div
          ref={menu}
          className="acilir-kutu"
          role="menu"
          aria-label={baslik}
          onKeyDown={(olay) => oklarlaGez(olay, OGE)}
        >
          {oge("edit", fark.degisiklikler, islevler.onDegisiklikler)}
          {oge("saat", nokta.noktalar, islevler.onNoktalar)}
        </div>
      )}
    </span>
  );
}
