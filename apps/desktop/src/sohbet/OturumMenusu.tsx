import { useEffect } from "react";
import { useAgacMetinleri } from "../agac/metinler";
import { useAltSohbetMetinleri } from "../altSohbet/metinler";
import { useFarkMetinleri } from "../fark/metinler";
import { useNoktaMetinleri } from "../noktalar/metinler";
import { useOnizlemeMetinleri } from "../onizleme/metinler";
import { oklarlaGez, useAcilirMenu } from "../ortak/acilirMenu";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import { usePlanMetinleri } from "../plan/metinler";
import { useTasimaMetinleri } from "../tasima/metinler";
import { useSohbetMetinleri } from "./metinler";
import "../ortak/ortak.css";

const OGE = "[role=menuitem]";

export interface OturumMenusuIslevleri {
  /** Absent among the chats, as the next one: both are about code. */
  onDegisiklikler?: () => void;
  /** Opens a new chat under this one; absent for the CLI's own sessions. */
  onAltSohbet?: () => void;
  onNoktalar?: () => void;
  /** Absent where the shell can show no page. */
  onOnizleme?: () => void;
  /** Absent for the CLI's own sessions: Phoenix keeps no record of them. */
  onAgac?: () => void;
  /** Whether the agent has to show a plan first; absent where it cannot be asked for one. */
  oncePlan?: { acik: boolean; onDegistir: (acik: boolean) => void };
  /** Absent while the agent works. */
  onKaldir?: () => void;
  /** The other providers' agents the chat can move to; absent while moving is off. */
  tasima?: { hedefler: readonly AjanTuru[]; onTasi: (hedef: AjanTuru) => void };
}

interface OturumMenusuProps {
  baslik: string;
  /** Absent for a session whose folder is not known. */
  islevler?: OturumMenusuIslevleri;
}

/** The session's title and the menu it opens: what can be seen of the session's folder. */
export function OturumMenusu({ baslik, islevler }: OturumMenusuProps) {
  const m = useSohbetMetinleri();
  const fark = useFarkMetinleri();
  const nokta = useNoktaMetinleri();
  const { onizleme } = useOnizlemeMetinleri();
  const tasima = useTasimaMetinleri();
  const agac = useAgacMetinleri();
  const plan = usePlanMetinleri();
  const alt = useAltSohbetMetinleri();
  const { acik, dugme, menu, degistir, kapat } = useAcilirMenu();

  useEffect(() => {
    if (acik) {
      menu.current?.querySelector<HTMLButtonElement>(OGE)?.focus();
    }
  }, [acik, menu]);

  if (!islevler) {
    return (
      <span className="ttl-yazi" title={baslik}>
        <span>{baslik}</span>
      </span>
    );
  }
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
  return (
    <span className="oturum-menusu">
      <button
        ref={dugme}
        type="button"
        className="ttl"
        title={baslik}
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
          {islevler.onAltSohbet && oge("plus", alt.ac, islevler.onAltSohbet)}
          {islevler.onDegisiklikler && oge("edit", fark.degisiklikler, islevler.onDegisiklikler)}
          {islevler.onNoktalar && oge("saat", nokta.noktalar, islevler.onNoktalar)}
          {islevler.onOnizleme && oge("globe", onizleme, islevler.onOnizleme)}
          {islevler.onAgac && oge("catal", agac.agac, islevler.onAgac)}
          {islevler.oncePlan &&
            oge("liste", islevler.oncePlan.acik ? plan.planIsteme : plan.oncePlan, () =>
              islevler.oncePlan?.onDegistir(!islevler.oncePlan.acik),
            )}
          {islevler.tasima?.hedefler.map((hedef) =>
            oge("arrow", tasima.baslik(AJAN_ADLARI[hedef].ad), () =>
              islevler.tasima?.onTasi(hedef),
            ),
          )}
          {islevler.onKaldir && oge("x", m.listedenKaldir, islevler.onKaldir)}
        </div>
      )}
    </span>
  );
}
