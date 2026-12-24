import { type FormEvent, useCallback, useEffect, useState } from "react";
import { GevsetildiIsareti } from "../ayarlar/GevsetildiIsareti";
import { KayitHatasi } from "../ayarlar/GuvenlikSayfasi";
import { ayarKimligi } from "../ayarlar/guvenlik/ayarYeri";
import { neden } from "../ayarlar/neden";
import { Anahtar, Grup, Satir } from "../ayarlar/parcalar";
import { Simge } from "../ortak/Simge";
import { useKilitler } from "../politika/kilitler";
import type { Istemci } from "../protokol/istemci";
import type { FinishNoticeReply } from "../protokol/uretilen/FinishNoticeReply";
import type { FinishNoticeRequest } from "../protokol/uretilen/FinishNoticeRequest";
import type { FinishNoticeState } from "../protokol/uretilen/FinishNoticeState";
import { useKucukZaman } from "../yedek/zaman";
import { useBitisMetinleri } from "./metinler";
import "./bitisBildirimi.css";

const BOS: FinishNoticeState = { on: false, host: null, last: null };
/** What the core sends (`FinishNotice`), with a session's id cut short. */
const ORNEK = '{"state":"finished","session":"01dc57dd…","seconds":134}';

interface BitisBildirimiProps {
  cekirdek: Pick<Istemci, "istek">;
  simdi?: () => Date;
  /** What the design's sample draws. */
  ilkDurum?: FinishNoticeState;
}

const simdikiAn = () => new Date();

/** A small message to an address of the user's after each run: off until they give one and switch it on. */
export function BitisBildirimi({ cekirdek, simdi = simdikiAn, ilkDurum }: BitisBildirimiProps) {
  const m = useBitisMetinleri();
  const zaman = useKucukZaman(simdi());
  const { bitisBildirimi: kilit } = useKilitler();
  const [durum, setDurum] = useState<FinishNoticeState>(ilkDurum ?? BOS);
  const [yazilan, setYazilan] = useState("");
  const [degisiyor, setDegisiyor] = useState(false);
  const [bekliyor, setBekliyor] = useState(false);
  const [hata, setHata] = useState<{ baslik: string; neden: string } | null>(null);

  const sor = useCallback(
    async (request: FinishNoticeRequest): Promise<FinishNoticeReply | null> => {
      const cevap = await cekirdek.istek({ method: "finish_notice", params: { request } });
      return cevap.type === "finish_notice" ? cevap.reply : null;
    },
    [cekirdek],
  );

  // Asked again when the policy file has changed what holds.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the lock is what may have changed
  useEffect(() => {
    if (ilkDurum) {
      return;
    }
    let gecerli = true;
    sor({ do: "look" })
      .then((cevap) => {
        if (gecerli && cevap?.kind === "state") {
          setDurum(cevap.state);
        }
      })
      .catch((sorun: unknown) => gecerli && setHata({ baslik: m.okunamadi, neden: neden(sorun) }));
    return () => {
      gecerli = false;
    };
  }, [sor, ilkDurum, kilit, m.okunamadi]);

  /** Whether it was done. */
  const yap = async (request: FinishNoticeRequest): Promise<boolean> => {
    setBekliyor(true);
    setHata(null);
    try {
      const cevap = await sor(request);
      if (cevap?.kind === "state") {
        setDurum(cevap.state);
        return true;
      }
      if (cevap?.kind === "refused") {
        setHata({ baslik: m.degismedi, neden: m.sorun[cevap.refusal] });
      }
    } catch (sorun) {
      setHata({ baslik: m.degismedi, neden: neden(sorun) });
    } finally {
      setBekliyor(false);
    }
    return false;
  };

  const kaydet = async (olay: FormEvent) => {
    olay.preventDefault();
    if (yazilan.trim() !== "" && (await yap({ do: "save", address: yazilan }))) {
      setYazilan("");
      setDegisiyor(false);
    }
  };

  const { host, last } = durum;
  const acik = durum.on && kilit === null;
  const sonuc =
    last &&
    (last.outcome.kind === "refused"
      ? m.kabulEdilmedi(last.outcome.status)
      : m.sonuclar[last.outcome.kind]);
  const dugme = (yazi: string, onClick: () => void) => (
    <button type="button" className="btn2" disabled={bekliyor} onClick={onClick}>
      {yazi}
    </button>
  );
  return (
    <>
      {hata && <KayitHatasi {...hata} />}
      <Grup baslik={m.baslik}>
        <Satir
          ad={m.ayar}
          aciklama={host === null ? `${m.aciklama} ${m.adresYok}` : m.aciklama}
          kilit={kilit}
          kimlik={ayarKimligi("bitisBildirimi")}
          isaret={acik && <GevsetildiIsareti />}
        >
          <Anahtar
            etiket={m.ayar}
            acik={acik}
            bekliyor={bekliyor}
            kapali={host === null}
            onDegistir={(on) => void yap({ do: "switch", on })}
          />
        </Satir>
        {kilit === null && (
          <>
            <Satir ad={m.adres} aciklama={m.adresAciklama}>
              {host !== null && !degisiyor ? (
                <div className="bbl-adres">
                  <span className="mono">https://{host}/…</span>
                  {dugme(m.degistir, () => setDegisiyor(true))}
                  {dugme(m.kaldir, () => void yap({ do: "remove" }))}
                </div>
              ) : (
                <form className="bbl-adres" onSubmit={(olay) => void kaydet(olay)}>
                  <input
                    className="inp mono"
                    aria-label={m.adres}
                    placeholder={m.yer}
                    value={yazilan}
                    autoComplete="off"
                    spellCheck={false}
                    onChange={(olay) => setYazilan(olay.target.value)}
                  />
                  <button
                    type="submit"
                    className="btn2"
                    disabled={bekliyor || yazilan.trim() === ""}
                  >
                    {m.kaydet}
                  </button>
                  {degisiyor &&
                    dugme(m.vazgec, () => {
                      setDegisiyor(false);
                      setYazilan("");
                      setHata(null);
                    })}
                </form>
              )}
            </Satir>
            <div className="bbl-blok">
              <span>{m.gonderilen}</span>
              <code className="mono">{ORNEK}</code>
            </div>
            <div className="bbl-dip">
              <Simge ad="lock" boyut={13} />
              <span>{m.not}</span>
              {host !== null && dugme(m.dene, () => void yap({ do: "try" }))}
            </div>
            {last && sonuc && (
              <div className="bbl-dip" role="status">
                <Simge ad={last.outcome.kind === "delivered" ? "check" : "alert"} boyut={13} />
                <span className={last.outcome.kind === "delivered" ? undefined : "bbl-olmadi"}>
                  {m.son(sonuc, zaman(last.at_ms))}
                </span>
              </div>
            )}
          </>
        )}
      </Grup>
    </>
  );
}
