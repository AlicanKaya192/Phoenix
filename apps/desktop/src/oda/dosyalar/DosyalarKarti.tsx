import { useId } from "react";
import { Simge } from "../../ortak/Simge";
import { DosyaAgaci, satirSayisi } from "./DosyaAgaci";
import type { DosyaVerisi } from "./dosyaVerisi";
import { bosMetni, durumMetni } from "./durumMetni";
import { useDosyaMetinleri } from "./metinler";
import "./dosyalar.css";

/** The changed files beside the agents (ekranlar.py `room`, `tree`); a press opens the tab. */
export function DosyalarKarti({
  klasor,
  degisiklikler,
  worktreeler,
  izler,
  onDosya,
  tumu,
}: DosyaVerisi) {
  const m = useDosyaMetinleri();
  const baslik = useId();
  const bulunan = degisiklikler.deger;
  const dosyalar = bulunan?.files ?? [];
  const ozet = [m.degisiklikSayisi(dosyalar.length), satirSayisi(dosyalar)];
  return (
    <section className="card dos-kart" aria-labelledby={baslik}>
      <div className="ch">
        <h2 id={baslik}>{m.dosyalar}</h2>
        <span className="sp" />
        {dosyalar.length > 0 && <span className="faint">{ozet.filter(Boolean).join(" · ")}</span>}
      </div>
      {!bulunan ? (
        <p className="help oda-bos">{durumMetni(m, { klasor, degisiklikler })}</p>
      ) : (
        <>
          {dosyalar.length === 0 ? (
            <p className="help oda-bos">{bosMetni(m, bulunan)}</p>
          ) : (
            <div className="dos-kaydir">
              <DosyaAgaci dosyalar={dosyalar} izler={izler} onDosya={onDosya} kisa />
            </div>
          )}
          <div className="dos-git">
            <Simge ad="branch" boyut={14} />
            <span className={bulunan.branch === null ? undefined : "mono dos-ad"}>
              {bulunan.branch ?? m.dalsiz}
            </span>
            {bulunan.base !== null && <span className="faint">← {bulunan.base}</span>}
            {tumu && (
              <>
                <span className="sp" />
                <span className="st st-ok">
                  <i />
                  {m.ciGecti}
                </span>
              </>
            )}
            <span className="faint dos-gitalt">
              {[
                bulunan.ahead !== null && m.commitOnde(bulunan.ahead),
                bulunan.behind !== null && m.geride(bulunan.behind),
                worktreeler.deger?.length && m.worktreeSayisi(worktreeler.deger.length),
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </div>
        </>
      )}
    </section>
  );
}
