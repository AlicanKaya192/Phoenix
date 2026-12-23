import { type ReactNode, useId, useState } from "react";
import { GevsetildiIsareti } from "../ayarlar/GevsetildiIsareti";
import { Grup, Satir } from "../ayarlar/parcalar";
import { IkincilDugme } from "../ortak/Dugme";
import { KilitNedeni } from "../politika/KilitNedeni";
import { useKilitler } from "../politika/kilitler";
import type { CodexAccess } from "../protokol/uretilen/CodexAccess";
import { useYardimMetinleri } from "../yardim/metinler";
import { YardimBalonu } from "../yardim/YardimBalonu";
import "./codexIzinleri.css";
import {
  type Gevseme,
  gevsemesi,
  ONAYLAR,
  onayGevsekMi,
  VARSAYILAN,
  YAZMA_ALANLARI,
} from "./erisim";
import { GevsetmePenceresi } from "./GevsetmePenceresi";
import { useCodexIzinMetinleri } from "./metinler";

export interface CodexIzni {
  erisim: CodexAccess;
  /** The user asked not to be warned again before "ask when it sees a need". */
  uyariGizli: boolean;
}

interface CodexIzinleriProps extends CodexIzni {
  onDegistir?: (izin: CodexIzni) => void;
  /** A change is being saved; the choices wait for the core's answer. */
  bekliyor?: boolean;
  /** The warning the design's sample draws open. */
  ilkSoru?: Gevseme;
}

function erisimle(eski: CodexAccess, gevseme: Gevseme): CodexAccess {
  return gevseme === "everywhere"
    ? { ...eski, write_scope: gevseme }
    : { ...eski, approval: gevseme };
}

/** When Codex asks and where it may write; loosening either needs a second yes. */
export function CodexIzinleri({
  erisim,
  uyariGizli,
  onDegistir,
  bekliyor = false,
  ilkSoru,
}: CodexIzinleriProps) {
  const m = useCodexIzinMetinleri();
  const yardim = useYardimMetinleri();
  const kilitler = useKilitler();
  const [sorulan, setSorulan] = useState<Gevseme | null>(ilkSoru ?? null);

  const sec = (yeni: CodexAccess) => {
    const gevseme = gevsemesi(erisim, yeni);
    if (gevseme === null || (gevseme === "when_needed" && uyariGizli)) {
      onDegistir?.({ erisim: yeni, uyariGizli });
    } else {
      setSorulan(gevseme);
    }
  };

  return (
    <>
      <Grup baslik="Codex" ek={<span className="cxi-not">{m.grupNotu}</span>}>
        <div className="cxi">
          <Secenekler
            baslik={m.neZamanSorsun}
            yardim={yardim.codexOnayi}
            degerler={ONAYLAR}
            metinler={m.onay}
            secili={erisim.approval}
            varsayilan={VARSAYILAN.approval}
            gevsek={onayGevsekMi(erisim.approval)}
            kilit={kilitler.codexOnay}
            bekliyor={bekliyor}
            onSec={(approval) => sec({ ...erisim, approval })}
          />
          <Secenekler
            baslik={m.nereyeYazabilsin}
            yardim={yardim.codexYazma}
            degerler={YAZMA_ALANLARI}
            metinler={m.yazma}
            secili={erisim.write_scope}
            varsayilan={VARSAYILAN.write_scope}
            gevsek={erisim.write_scope === "everywhere"}
            kilit={kilitler.codexYazma}
            bekliyor={bekliyor}
            onSec={(write_scope) => sec({ ...erisim, write_scope })}
          />
        </div>
        {uyariGizli && (
          <Satir ad={m.uyariSatiri} aciklama={m.uyariSatiriAciklama(m.onay.when_needed.ad)}>
            <IkincilDugme
              devreDisi={bekliyor}
              onClick={() => onDegistir?.({ erisim, uyariGizli: false })}
            >
              {m.uyariyiAc}
            </IkincilDugme>
          </Satir>
        )}
      </Grup>
      {sorulan && (
        <GevsetmePenceresi
          gevseme={sorulan}
          erisim={erisim}
          onDegistir={(birDahaGosterme) => {
            setSorulan(null);
            onDegistir?.({
              erisim: erisimle(erisim, sorulan),
              uyariGizli: uyariGizli || birDahaGosterme,
            });
          }}
          onKapat={() => setSorulan(null)}
        />
      )}
    </>
  );
}

interface SeceneklerProps<T extends string> {
  baslik: string;
  yardim: { ne: string; degisen: string };
  degerler: readonly T[];
  metinler: Record<T, { ad: string; aciklama: string }>;
  secili: T;
  varsayilan: T;
  gevsek: boolean;
  /** Why the policy file locks the choice; `null` when it does not. */
  kilit: string | null;
  bekliyor: boolean;
  onSec: (deger: T) => void;
}

function Secenekler<T extends string>({
  baslik,
  yardim,
  degerler,
  metinler,
  secili,
  varsayilan,
  gevsek,
  kilit,
  bekliyor,
  onSec,
}: SeceneklerProps<T>): ReactNode {
  const m = useCodexIzinMetinleri();
  const ad = useId();
  const kilitli = kilit !== null;
  const neden = `${ad}-kilit`;
  return (
    <div className="cxi-kume" role="radiogroup" aria-labelledby={ad} aria-busy={bekliyor}>
      <div className="cxi-bas">
        <b id={ad}>{baslik}</b>
        <YardimBalonu ad={baslik} {...yardim} />
        {gevsek && (
          <>
            <GevsetildiIsareti />
            <span className="sp" />
            {!kilitli && (
              <button
                type="button"
                className="lnk"
                disabled={bekliyor}
                onClick={() => onSec(varsayilan)}
              >
                {m.varsayilanaDon}
              </button>
            )}
          </>
        )}
      </div>
      {kilitli && (
        <div className="pol-tek">
          <KilitNedeni kimlik={neden}>{kilit}</KilitNedeni>
        </div>
      )}
      {degerler.map((deger) => {
        const { ad: secenekAdi, aciklama } = metinler[deger];
        const secildi = deger === secili;
        return (
          <label
            key={deger}
            className={[
              "cxi-secenek",
              secildi && "on",
              secildi && gevsek && "cxi-gevsek",
              kilitli && "pol-kapali",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <input
              type="radio"
              className="x4a-cb-girdi"
              name={ad}
              aria-label={secenekAdi}
              aria-describedby={kilitli ? `${ad}-${deger} ${neden}` : `${ad}-${deger}`}
              checked={secildi}
              disabled={bekliyor || kilitli}
              onChange={() => onSec(deger)}
            />
            <i className="cxi-isaret" aria-hidden="true" />
            <div>
              <div className="cxi-ad">
                <b>{secenekAdi}</b>
                {deger === varsayilan && <span className="pill">{m.varsayilan}</span>}
              </div>
              <p id={`${ad}-${deger}`}>{aciklama}</p>
            </div>
          </label>
        );
      })}
    </div>
  );
}
