import { type KeyboardEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { AjanLogosu } from "../ortak/AjanLogosu";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { IkincilDugme } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import type { ChangedFile } from "../protokol/uretilen/ChangedFile";
import type { FileDifference } from "../protokol/uretilen/FileDifference";
import { FarkSatirlari } from "./FarkSatirlari";
import type { FarkSatirYeri } from "./farkSatiri";
import { useFarkMetinleri } from "./metinler";
import { RiskKutusu, Riskler, RiskRozeti } from "./Riskler";
import { riskliKaliplar } from "./riskliKalip";
import { ayniYer, type FarkYorumu } from "./yorum";

interface FarkGorunumuProps {
  dosyalar: readonly ChangedFile[];
  /** The path of the file shown. */
  secili: string | null;
  onSec: (yol: string) => void;
  /** The difference of the shown file; `null` while it is read. */
  fark: FileDifference | null;
  /** The agent the comments go to. */
  ajan: AjanTuru;
  yorumlar: readonly FarkYorumu[];
  /** Absent where nothing can be sent, such as a read-only session. */
  onYorum?: (yer: FarkSatirYeri, metin: string) => void;
  onYorumuSil?: (yorum: FarkYorumu) => void;
  onGonder?: () => void;
  gonderiliyor?: boolean;
  /** Shown instead of the files: why there is nothing to show. */
  bos?: string | null;
  /** Said above the bar, such as that the comments could not be sent. */
  hata?: string | null;
  saat: (ms: number) => string;
  /** Opens with the box on this line; only the design's sample does. */
  ilkYer?: FarkSatirYeri & { metin: string };
  /** Opens with the reason of this line's risk; only the design's sample does. */
  ilkRisk?: number;
}

/** What changed, a file at a time, with the user's comments on its lines (v4d.py `sohbet_fark`). */
export function FarkGorunumu({
  dosyalar,
  secili,
  onSec,
  fark,
  ajan,
  yorumlar,
  onYorum,
  onYorumuSil,
  onGonder,
  gonderiliyor = false,
  bos,
  hata,
  saat,
  ilkYer,
  ilkRisk,
}: FarkGorunumuProps) {
  const m = useFarkMetinleri();
  const [yazilan, setYazilan] = useState<(FarkSatirYeri & { metin: string }) | null>(
    ilkYer ?? null,
  );
  const [acikRisk, setAcikRisk] = useState<{ yol: string | null; no: number } | null>(
    ilkRisk === undefined ? null : { yol: secili, no: ilkRisk },
  );
  const satirlar = useRef<HTMLElement>(null);
  const dosya = dosyalar.find((aday) => aday.path === secili) ?? null;
  const riskler = useMemo(
    () => (secili !== null && fark ? riskliKaliplar(secili, fark.hunks) : []),
    [secili, fark],
  );
  const riskAcikMi = (no: number) => acikRisk?.yol === secili && acikRisk.no === no;
  const buradakiRisk = ({ taraf, no }: FarkSatirYeri) =>
    taraf === "yeni" ? riskler.find((risk) => risk.no === no) : undefined;
  const buradaki = (yer: FarkSatirYeri) =>
    yorumlar.find((yorum) => dosya && ayniYer(yorum, dosya.path, yer));
  const yaziliyorMu = (yer: FarkSatirYeri) => yazilan?.taraf === yer.taraf && yazilan.no === yer.no;
  const topla = (alan: "added" | "removed") =>
    dosyalar.reduce((toplam, aday) => toplam + aday[alan], 0);

  const yorumYeri = (yer: FarkSatirYeri) => {
    const yorum = buradaki(yer);
    if (yazilan && yaziliyorMu(yer)) {
      return (
        <YorumKutusu
          metin={yazilan.metin}
          onMetin={(metin) => setYazilan({ ...yer, metin })}
          onVazgec={() => setYazilan(null)}
          onEkle={() => {
            onYorum?.(yer, yazilan.metin.trim());
            setYazilan(null);
          }}
        />
      );
    }
    return (
      yorum && (
        <div className="fark-yorum">
          <div className="fark-yorum-bas">
            <b>{m.sen}</b>
            <span className="faint">{saat(yorum.anMs)}</span>
            <span className="sp" />
            <button
              type="button"
              className="ibtn"
              aria-label={m.duzenle}
              title={m.duzenle}
              onClick={() => setYazilan({ ...yer, metin: yorum.metin })}
            >
              <Simge ad="edit" boyut={13} />
            </button>
            <button
              type="button"
              className="ibtn"
              aria-label={m.sil}
              title={m.sil}
              onClick={() => onYorumuSil?.(yorum)}
            >
              <Simge ad="x" boyut={13} />
            </button>
          </div>
          <span>{yorum.metin}</span>
        </div>
      )
    );
  };

  if (bos) {
    return (
      <section className="fark-kaydir fark-bos" aria-label={m.degisiklikler}>
        <p>{bos}</p>
      </section>
    );
  }
  return (
    <>
      <div className="fark-sekmeler">
        <div className="fark-dosyalar" role="tablist" aria-label={m.degisiklikler}>
          {dosyalar.map((aday) => (
            <button
              key={aday.path}
              type="button"
              role="tab"
              aria-selected={aday.path === secili}
              className={aday.path === secili ? "fark-sekme on" : "fark-sekme"}
              title={aday.path}
              onClick={() => {
                setYazilan(null);
                setAcikRisk(null);
                onSec(aday.path);
              }}
            >
              <Simge ad={aday.hidden ? "lock" : "file"} boyut={13} />
              <span className="mono">{aday.path}</span>
              <Sayilar dosya={aday} />
              {aday.path === secili && riskler.length > 0 && (
                <span className="fark-risk-sayisi" title={m.riskli.sayi(riskler.length)}>
                  <Simge ad="alert" boyut={11} />
                  {riskler.length}
                </span>
              )}
            </button>
          ))}
        </div>
        <span className="faint">
          {m.toplam(dosyalar.length, `+${topla("added")} −${topla("removed")}`)}
        </span>
      </div>
      <section ref={satirlar} className="fark-kaydir" aria-label={secili ?? m.degisiklikler}>
        {dosya && (
          <div className="diff">
            <div className="dhead">
              <Simge ad={dosya.hidden ? "lock" : "edit"} boyut={14} />
              <span className="mono">
                {dosya.old_path ? `${dosya.old_path} → ${dosya.path}` : dosya.path}
              </span>
              <Sayilar dosya={dosya} />
              {riskler.length > 0 && (
                <span className="fark-rozet">
                  <Simge ad="alert" boyut={12} />
                  {m.riskli.sayi(riskler.length)}
                </span>
              )}
              <span className="sp" />
              <span className="faint">{m.tur[dosya.kind]}</span>
            </div>
            <DosyaGovdesi dosya={dosya} fark={fark}>
              {fark && (
                <FarkSatirlari
                  hunks={fark.hunks}
                  secili={(yer) => yaziliyorMu(yer) || buradaki(yer) !== undefined}
                  numara={(yer) =>
                    onYorum && (
                      <button
                        type="button"
                        className="ln fark-numara"
                        aria-label={m.satiraYorum(yer.no, yer.taraf === "eski")}
                        onClick={() => setYazilan({ ...yer, metin: buradaki(yer)?.metin ?? "" })}
                      >
                        {yer.no}
                      </button>
                    )
                  }
                  sonunda={(yer) => {
                    const risk = buradakiRisk(yer);
                    return (
                      risk && (
                        <RiskRozeti
                          risk={risk}
                          acik={riskAcikMi(risk.no)}
                          onClick={() =>
                            setAcikRisk(riskAcikMi(risk.no) ? null : { yol: secili, no: risk.no })
                          }
                        />
                      )
                    );
                  }}
                  altinda={(yer) => {
                    const risk = buradakiRisk(yer);
                    return (
                      <>
                        {risk && riskAcikMi(risk.no) && <RiskKutusu risk={risk} />}
                        {yorumYeri(yer)}
                      </>
                    );
                  }}
                />
              )}
            </DosyaGovdesi>
          </div>
        )}
      </section>
      {riskler.length > 0 && (
        <Riskler
          riskler={riskler}
          onSec={(no) => {
            setAcikRisk({ yol: secili, no });
            satirlar.current
              ?.querySelector(`[data-risk="${no}"]`)
              ?.closest(".dl")
              ?.scrollIntoView({ block: "center", inline: "nearest" });
          }}
        />
      )}
      {onGonder && (
        <div className="fark-cubuk">
          <b>{m.yorumSayisi(yorumlar.length)}</b>
          {hata ? (
            <span className="errc" role="alert">
              {hata}
            </span>
          ) : (
            <span className="faint">{m.yalnizcaYorumlar}</span>
          )}
          <span className="sp" />
          <IkincilDugme
            cesit="birincil"
            devreDisi={yorumlar.length === 0 || gonderiliyor}
            onClick={onGonder}
          >
            <AjanLogosu tur={ajan} boyut={16} halka="var(--accent)" />
            {m.gonder(AJAN_ADLARI[ajan].ad)}
          </IkincilDugme>
        </div>
      )}
    </>
  );
}

function Sayilar({ dosya }: { dosya: ChangedFile }) {
  return (
    !dosya.hidden &&
    !dosya.binary && (
      <>
        {dosya.added > 0 && <span className="okc">{`+${dosya.added}`}</span>}
        {dosya.removed > 0 && <span className="errc">{`−${dosya.removed}`}</span>}
      </>
    )
  );
}

interface DosyaGovdesiProps {
  dosya: ChangedFile;
  fark: FileDifference | null;
  children: ReactNode;
}

/** The lines, or why there are none. */
function DosyaGovdesi({ dosya, fark, children }: DosyaGovdesiProps) {
  const m = useFarkMetinleri();
  const neden = dosya.hidden
    ? m.gizli
    : dosya.binary
      ? m.ikili
      : fark === null
        ? m.okunuyor
        : fark.hunks.length === 0 && !fark.truncated
          ? m.satirYok
          : null;
  if (neden) {
    return <p className="fark-not">{neden}</p>;
  }
  return (
    <>
      <div className="dbody mono fark-govde">
        <div className="fark-satirlar">{children}</div>
      </div>
      {fark?.truncated && <p className="fark-not">{m.kisaltildi}</p>}
    </>
  );
}

interface YorumKutusuProps {
  metin: string;
  onMetin: (metin: string) => void;
  onVazgec: () => void;
  onEkle: () => void;
}

function YorumKutusu({ metin, onMetin, onVazgec, onEkle }: YorumKutusuProps) {
  const m = useFarkMetinleri();
  const alan = useRef<HTMLTextAreaElement>(null);
  const bos = metin.trim() === "";
  useEffect(() => alan.current?.focus(), []);

  const tus = (olay: KeyboardEvent) => {
    if (olay.key === "Escape") {
      // The view behind it stays open.
      olay.stopPropagation();
      onVazgec();
    } else if (olay.key === "Enter" && (olay.ctrlKey || olay.metaKey) && !bos) {
      olay.preventDefault();
      onEkle();
    }
  };

  return (
    <div className="fark-kutu">
      <label className="flbl">
        {m.satiraYaz}
        <textarea
          ref={alan}
          rows={2}
          value={metin}
          onChange={(olay) => onMetin(olay.target.value)}
          onKeyDown={tus}
        />
      </label>
      <div className="fark-dugmeler">
        <IkincilDugme onClick={onVazgec}>{m.vazgec}</IkincilDugme>
        <IkincilDugme cesit="birincil" devreDisi={bos} onClick={onEkle}>
          {m.ekle}
        </IkincilDugme>
      </div>
    </div>
  );
}
