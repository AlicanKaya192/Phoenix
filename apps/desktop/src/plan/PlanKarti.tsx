import { useContext, useId, useState } from "react";
import { useZaman } from "../devir/baglam";
import { Simge } from "../ortak/Simge";
import type { PlanLine } from "../protokol/uretilen/PlanLine";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { PlanPaneliBaglami } from "./acikPlan";
import { usePlanMetinleri } from "./metinler";
import { planBasligi } from "./planBasligi";
import { adimlar, ilkBitmeyen, numarala, type Plan } from "./planDurumu";
import "./plan.css";

interface PlanKartiProps {
  plan: Plan;
  /** Absent where the session cannot be answered from, such as a read-only one. */
  onYanit?: (onay: boolean) => Promise<void>;
}

/** The plan an agent waits with; nothing it did not name gets written before a yes. */
export function PlanKarti({ plan, onYanit }: PlanKartiProps) {
  const m = usePlanMetinleri();
  const { zamanAsimi } = useSohbetMetinleri();
  const zaman = useZaman();
  const ozetKimligi = useId();
  const [ozetAcik, setOzetAcik] = useState(false);
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const { onceki, satirlar } = plan;
  const bekliyor = plan.onay === null;
  const degisti = bekliyor && onceki !== null;
  const baslik = planBasligi(m, plan);
  const sayi = m.adimSayisi(adimlar(satirlar).length);
  const ozetAdi = onceki && m.onaylananOzet(zaman(new Date(onceki.anMs)));
  const bitmeyen = ilkBitmeyen(satirlar);
  const panel = useContext(PlanPaneliBaglami);
  // All of it is read beside the chat then; the card keeps the answer.
  const kisa = panel?.acik === plan.istekKimligi;

  const yanitla = async (onay: boolean) => {
    if (!onYanit) {
      return;
    }
    setGonderiliyor(true);
    try {
      await onYanit(onay);
    } catch (hata) {
      console.error("phoenix: the answer to the plan was not accepted", hata);
      setGonderiliyor(false);
    }
  };

  return (
    <fieldset className={`perm ${degisti ? "x4a-warn" : "x4a-nt"}`} aria-label={baslik}>
      <div className="phead pln-bas">
        <Simge ad="liste" boyut={16} renk={degisti ? "var(--warn)" : "var(--muted)"} />
        <b>{baslik}</b>
        <span className="sp" />
        {plan.kaynak === "timeout" && <span className="faint">{zamanAsimi}</span>}
        {ozetAdi && !kisa && (
          <button
            type="button"
            className="lnk"
            aria-expanded={ozetAcik}
            aria-controls={ozetKimligi}
            onClick={() => setOzetAcik(!ozetAcik)}
          >
            {ozetAdi}
          </button>
        )}
        {!degisti && <span className="pill">{sayi}</span>}
        {kisa ? (
          <span className="faint">{m.acik}</span>
        ) : (
          panel && (
            <button type="button" className="lnk" onClick={() => panel.ac(plan)}>
              {m.ac}
            </button>
          )
        )}
      </div>
      {onceki && ozetAdi && ozetAcik && !kisa && (
        <div id={ozetKimligi} className="pln-ozet">
          <Adimlar satirlar={onceki.satirlar} ad={ozetAdi} />
        </div>
      )}
      {(degisti || (plan.not && !kisa)) && (
        <p className="pln-not">
          {[!kisa && plan.not, degisti && m.oncekiGecersiz].filter(Boolean).join(" ")}
        </p>
      )}
      {!kisa && <Adimlar satirlar={satirlar} ad={sayi} />}
      {bekliyor && !kisa && <p className="help">{m.kabuk}</p>}
      {bekliyor && onYanit && (
        <div className="pln-dugmeler">
          <span className="help">
            {degisti && bitmeyen !== null ? m.adimdanSonrasi(bitmeyen) : m.ozetKaydedilir}
          </span>
          <button
            type="button"
            className="btn2"
            disabled={gonderiliyor}
            onClick={() => void yanitla(false)}
          >
            {m.reddet}
          </button>
          <button
            type="button"
            className="btn2 pri"
            disabled={gonderiliyor}
            onClick={() => void yanitla(true)}
          >
            {degisti ? m.yenidenOnayla : m.onayla}
          </button>
        </div>
      )}
    </fieldset>
  );
}

/** Nothing is cut short here: the user approves what they see. */
function Adimlar({ satirlar, ad }: { satirlar: readonly PlanLine[]; ad: string }) {
  const m = usePlanMetinleri();
  return (
    <ul className="pln-adimlar" aria-label={ad}>
      {numarala(satirlar).map(({ satir, no }, sira) => (
        <li
          // The lines of a card never change their order.
          // biome-ignore lint/suspicious/noArrayIndexKey: see above
          key={sira}
          className={`pln-adim pln-${satir.mark}`}
        >
          <Isaret mark={satir.mark} no={no} />
          <span className="pln-yazi">{satir.text}</span>
          <span className="pln-yollar mono">
            {satir.paths.length === 0 && <span className="faint">{m.dosyaYazmaz}</span>}
            {[...new Set(satir.paths)].map((yol) => (
              <span key={yol}>
                {yol}
                {/[\\/]$/.test(yol) && <span className="faint">{` · ${m.klasorunTamami}`}</span>}
              </span>
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Isaret({ mark, no }: { mark: PlanLine["mark"]; no: number | null }) {
  const m = usePlanMetinleri();
  if (mark === "finished") {
    return (
      <span role="img" className="pln-bitti" aria-label={m.isaret.finished}>
        <Simge ad="check" boyut={14} kalinlik={2.2} />
      </span>
    );
  }
  return (
    <span className="pln-isaret">
      {mark === "added" && (
        <span role="img" className="mono" aria-label={m.isaret.added}>
          +
        </span>
      )}
      {mark === "removed" && (
        <span role="img" className="mono" aria-label={m.isaret.removed}>
          −
        </span>
      )}
      {mark === "kept" && <span />}
      {no !== null && <span className="k">{no}</span>}
    </span>
  );
}
