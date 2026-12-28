import { type ReactNode, useContext } from "react";
import { usePanelGenisligi } from "../belge/PanelKenari";
import { DilBaglami } from "../dil/dil";
import { AjanLogosu } from "../ortak/AjanLogosu";
import { AJAN_ADLARI } from "../ortak/ajanlar";
import { IkincilDugme, SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import type { ChangedFile } from "../protokol/uretilen/ChangedFile";
import type { CheckpointInfo } from "../protokol/uretilen/CheckpointInfo";
import { useNoktaMetinleri } from "./metinler";
import "../sohbet/sohbet.css";
import "./noktalar.css";

const GUN_MS = 86_400_000;

/** What the user is told after pressing "restore". */
export type GeriYuklemeSonucu =
  { durum: "yuklendi"; dokunulmayan: number } | { durum: "mesgul" } | { durum: "olmadi" };

interface KontrolNoktalariProps {
  /** The newest first; `null` while they are read. */
  noktalar: readonly CheckpointInfo[] | null;
  okunamadi?: boolean;
  secili: string | null;
  onSec: (kimlik: string | null) => void;
  /** What going back to the chosen one would do; `null` while that is looked at. */
  onizleme: readonly ChangedFile[] | null;
  yukleniyor?: boolean;
  onGeriYukle: () => void;
  sonuc?: GeriYuklemeSonucu | null;
  onKapat: () => void;
  simdi: Date;
}

/** The kept moments of a session's folder and the way back to them (v4d.py `sohbet_noktalar`). */
export function KontrolNoktalari({
  noktalar,
  okunamadi = false,
  secili,
  onSec,
  onizleme,
  yukleniyor = false,
  onGeriYukle,
  sonuc,
  onKapat,
  simdi,
}: KontrolNoktalariProps) {
  const m = useNoktaMetinleri();
  const an = useAnMetni(simdi);
  const { stil, kenar } = usePanelGenisligi("noktalar");
  const bosYazi = okunamadi
    ? m.okunamadi
    : noktalar === null
      ? m.okunuyor
      : noktalar.length === 0
        ? m.bos
        : null;
  return (
    <aside className="yan-panel nok" aria-label={m.noktalar} style={stil}>
      {kenar}
      <div className="nok-bas">
        <b>{m.noktalar}</b>
        <span className="sp" />
        {noktalar && noktalar.length > 0 && (
          <span className="faint">{m.sayi(noktalar.length)}</span>
        )}
        <SimgeDugmesi simge="x" boyut={15} etiket={m.kapat} onClick={onKapat} />
      </div>
      {sonuc && <Sonuc sonuc={sonuc} />}
      {bosYazi && <p className="nok-bos">{bosYazi}</p>}
      <div className="nok-liste">
        {noktalar?.map((nokta) => {
          const acik = nokta.id === secili;
          return (
            <div key={nokta.id}>
              <button
                type="button"
                className={acik ? "nok-satir on" : "nok-satir"}
                aria-expanded={acik}
                onClick={() => onSec(acik ? null : nokta.id)}
              >
                <span className="nok-isaret" />
                <span className="mono">{an(nokta.taken_at_ms)}</span>
                <span className="pcol">
                  <b>{m.neden[nokta.reason]}</b>
                  <span className="nok-kim">
                    {nokta.agent && (
                      <AjanLogosu
                        tur={nokta.agent}
                        boyut={18}
                        halka={acik ? "var(--raised)" : "var(--side)"}
                      />
                    )}
                    {nokta.agent ? AJAN_ADLARI[nokta.agent].ad : m.phoenix}
                  </span>
                </span>
                <span className="sp" />
                <span className="faint">{m.dosya(nokta.files_changed)}</span>
              </button>
              {acik && (
                <Onizleme
                  dosyalar={onizleme}
                  yukleniyor={yukleniyor}
                  onVazgec={() => onSec(null)}
                  onGeriYukle={onGeriYukle}
                />
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
}

function Sonuc({ sonuc }: { sonuc: GeriYuklemeSonucu }) {
  const m = useNoktaMetinleri();
  const tamam = sonuc.durum === "yuklendi";
  return (
    <div className={tamam ? "nok-sonuc" : "nok-sonuc uyari"} role="status">
      <Simge ad={tamam ? "check" : "alert"} boyut={14} />
      <span>
        {m[sonuc.durum]}
        {sonuc.durum === "yuklendi" && sonuc.dokunulmayan > 0 && (
          <> {m.dokunulmadi(sonuc.dokunulmayan)}</>
        )}
      </span>
    </div>
  );
}

interface OnizlemeProps {
  dosyalar: readonly ChangedFile[] | null;
  yukleniyor: boolean;
  onVazgec: () => void;
  onGeriYukle: () => void;
}

function Onizleme({ dosyalar, yukleniyor, onVazgec, onGeriYukle }: OnizlemeProps) {
  const m = useNoktaMetinleri();
  const bos = dosyalar === null || dosyalar.length === 0;
  return (
    <div className="nok-onizleme">
      <span className="flbl">
        <Simge ad="geri" boyut={13} />
        {m.buNoktayaDon}
      </span>
      {bos ? (
        <span className="help">{dosyalar === null ? m.onizleniyor : m.aynisi}</span>
      ) : (
        <div className="nok-dosyalar">
          {dosyalar.map((dosya) => (
            <div className="nok-dosya" key={dosya.path}>
              <Simge ad="file" boyut={13} />
              <span className="mono" title={dosya.path}>
                {dosya.path}
              </span>
              <span className="sp" />
              {dosya.added > 0 && <span className="mono okc">{`+${dosya.added}`}</span>}
              {dosya.removed > 0 && <span className="mono errc">{`−${dosya.removed}`}</span>}
            </div>
          ))}
        </div>
      )}
      <Not simge="info">{m.yeniNokta}</Not>
      <Not simge="lock">{m.gizliler}</Not>
      <div className="nok-dugmeler">
        <IkincilDugme devreDisi={yukleniyor} onClick={onVazgec}>
          {m.vazgec}
        </IkincilDugme>
        <IkincilDugme cesit="birincil" devreDisi={bos || yukleniyor} onClick={onGeriYukle}>
          {yukleniyor ? m.yukleniyor : m.geriYukle}
        </IkincilDugme>
      </div>
    </div>
  );
}

function Not({ simge, children }: { simge: "info" | "lock"; children: ReactNode }) {
  return (
    <span className="help nok-not">
      <Simge ad={simge} boyut={13} />
      <span>{children}</span>
    </span>
  );
}

/** The second counts here: several are taken within a minute. Older ones say the day too. */
function useAnMetni(simdi: Date): (ms: number) => string {
  const dil = useContext(DilBaglami);
  const saat = new Intl.DateTimeFormat(dil, { timeStyle: "medium", hourCycle: "h23" });
  const gun = new Intl.DateTimeFormat(dil, { day: "numeric", month: "short" });
  const bugun = new Date(simdi).setHours(0, 0, 0, 0);
  return (ms) =>
    ms >= bugun && ms < bugun + GUN_MS ? saat.format(ms) : `${gun.format(ms)} ${saat.format(ms)}`;
}
