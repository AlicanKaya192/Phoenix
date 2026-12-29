import { useState } from "react";
import { Logo } from "../ortak/Logo";
import { odagiIcerideTut, useIlkOdak } from "../ortak/pencereOdagi";
import { Simge } from "../ortak/Simge";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { useUygulamaMetinleri } from "../uygulama/metinler";
import { Arama } from "./Arama";
import { geriGit, useGeri } from "./geri";
import { useMobilMetinleri } from "./metinler";
import { SohbetListesi } from "./SohbetListesi";
import type { Suregiden } from "./SohbetSatiri";

interface YanMenuProps {
  sohbetler: readonly SessionSummary[];
  suregiden: Suregiden;
  onAc: (kimlik: string) => void;
  onYeni: () => void;
  onKapat: () => void;
}

/** Every chat from any page, and the way to a new one. It comes from the left. */
export function YanMenu({ sohbetler, suregiden, onAc, onYeni, onKapat }: YanMenuProps) {
  const m = useMobilMetinleri();
  const { menu } = useUygulamaMetinleri();
  const [aranan, setAranan] = useState("");
  const panel = useIlkOdak<HTMLDivElement>();
  useGeri(true, onKapat);
  return (
    <div className="mbl-perde">
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the way back closes it as well */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: Escape does the same */}
      <div className="mbl-perde-arka" onClick={geriGit} />
      <div
        ref={panel}
        className="mbl-yan-menu"
        role="dialog"
        aria-modal="true"
        aria-label={menu}
        tabIndex={-1}
        onKeyDown={(olay) => {
          odagiIcerideTut(olay);
          if (olay.key === "Escape") {
            geriGit();
          }
        }}
      >
        <div className="mbl-yan-bas">
          <Logo size={28} />
          <b>Phoenix</b>
        </div>
        <div className="mbl-kaydir mbl-yan-liste">
          <SohbetListesi sohbetler={sohbetler} suregiden={suregiden} aranan={aranan} onAc={onAc} />
        </div>
        <div className="mbl-yan-alt">
          <Arama deger={aranan} onDegis={setAranan} />
          <button type="button" className="mbl-gonder" aria-label={m.yeniSohbet} onClick={onYeni}>
            <Simge ad="edit" boyut={19} />
          </button>
        </div>
      </div>
    </div>
  );
}
